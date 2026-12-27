"""Compare in-stock listings for one requested quantity. Prices in paise."""
import re
from decimal import Decimal, ROUND_CEILING

UNITS = {
    "g": ("mass", 1), "kg": ("mass", 1000),
    "ml": ("volume", 1), "l": ("volume", 1000),
    "pc": ("count", 1), "pack": ("pack", 1), "bunch": ("bunch", 1),
}


def amount(value):
    s = str(value).strip().lower()
    if re.fullmatch(r"[1-9]\d{0,2}", s):
        s += " pc"
    for pattern, unit in [(r"kilograms?|kgs", "kg"), (r"grams?|gms?", "g"),
                          (r"millilit(?:re|er)s?|mls", "ml"), (r"lit(?:re|er)s?|ltrs?", "l"),
                          (r"pieces?|pcs|units?|eggs?|bars?|bulbs?|heads?", "pc"), (r"bunches", "bunch"), (r"packets?|packs", "pack")]:
        s = re.sub(pattern + r"\b", unit, s)
    match = re.fullmatch(r"(?:(\d+)\s*[x\u00d7]\s*)?(\d+(?:\.\d+)?)\s*(kg|g|ml|l|pc|pack|bunch)", s)
    if not match or len(s)>48:
        return None
    multiple, number, unit = match.groups()
    kind, scale = UNITS[unit]
    size = Decimal(number)*scale*int(multiple or 1)
    if size <= 0 or (kind in ("pack","count","bunch") and size != int(size)):
        return None
    return kind, size


def pieces_in_listing(name, label):
    """Count explicit multipacks. A weight alone implies one only for bar products."""
    text = f"{name} {label}".casefold()
    if re.search(r"\b(drink|shake|spread|powder|cookies?|biscuits?|dessert|cake|ice cream)\b", text):
        return None
    counts = re.findall(r"\bpack\s+of\s+(\d+)\b|\b(\d+)\s*(?:pcs?|pieces?|bars?|units?)\b"
                        r"|\b(\d+)\s*[x\u00d7]\s*\d+(?:\.\d+)?\s*(?:g|gm|kg|ml|l)\b"
                        r"|\b\d+(?:\.\d+)?\s*(?:g|gm|kg|ml|l)\s*[x\u00d7]\s*(\d+)\b", text)
    if counts:
        values = {int(''.join(group)) for group in counts}
        return values.pop() if len(values)==1 and 0 not in values else None
    if re.search(r"\b(multipack|combo|assorted|bites|minis|gift|box|pack of|bundle)\b", text):
        return None
    size = amount(label)
    if size and size[0] == "mass" and re.search(r"\b(dairy milk|chocolate|bar|kitkat|snickers)\b", text):
        return 1
    return None


def product_words(text):
    # Fold common plural endings without substring matches (pad != padding).
    def singular(word):
        if word.endswith("ies") and len(word)>4 and word not in {"cookies","brownies"}:
            return word[:-3]+"y"
        if word.endswith(("ches","shes","xes","oes")):
            return word[:-2]
        if len(word)>3 and word.endswith("s") and not word.endswith(("ss","us","is")):
            return word[:-1]
        return word
    return {singular(w) for w in re.findall(r"\w+", text.casefold())}


# Only rewrite standalone produce names. Keep specific varieties and brands intact.
PRODUCE = {
    "Potato": ("Aloo", "alu", "potatoes"),
    "Onion": ("Pyaz", "pyaaz", "onions"),
    "Tomato": ("Tamatar", "tomatoes"),
    "Lemon": ("Nimbu", "neembu", "lemons"),
    "Coriander Leaves": ("Dhaniya", "dhania", "hara dhania", "hara dhaniya",
                         "coriander leaves", "fresh coriander", "cilantro", "coriander leaf"),
    "Spinach": ("Palak",), "Cauliflower": ("Phool gobhi", "phool gobi"),
    "Green Chilli": ("Hari mirch", "green chili", "green chillies"),
    "Ginger": ("Adrak",), "Garlic": ("Lahsun", "lehsun"),
}
PRODUCE_LOOKUP = {alias.casefold(): key for key, aliases in PRODUCE.items() for alias in (key, *aliases)}


def fresh_match(query, name):
    query = PRODUCE_LOOKUP.get(query.casefold())
    if not query:
        return None
    title = re.sub(r"[\W_]+", " ", str(name).casefold()).strip()
    aliases = (query, *PRODUCE[query]) + (("coriander",) if query == "Coriander Leaves" else ())
    if not any(" "+alias.casefold()+" " in " "+title+" " for alias in aliases):
        return False
    return not re.search(r"\b(seeds?|powder|masala|paste|juice|sauce|chips?|fries|frozen|pickle|oil|"
                         r"dried|dry|flavou?r|soap|drink|mint|ketchup|puree|soup|mix|dehydrated|"
                         r"candy|syrup|snacks?|biscuits?|seasoning|extract|cleaner|detergent|"
                         r"sweet potato|spring onion|sir[kc]a|ginger garlic)\b", title)


def matches_name(query, name):
    fresh = fresh_match(query, name)
    if fresh is not None:
        return fresh
    words, tokens = product_words(query), product_words(str(name))
    if not words or not words <= tokens:
        return False
    variants = {"powder", "chocolate", "soap", "shampoo", "biscuit", "cookie",
                "cream", "condensed", "flavoured", "almond", "soy", "vegan",
                "oat", "coconut", "butter", "cheese", "sauce", "drink"}
    if "dairy milk" not in query.casefold():
        if (tokens - words) & variants or ("milk" in words and "cadbury" in tokens):
            return False
    return True


def offers_for(query, quantity, result, reasons=None, semantic=False):
    named = stocked = returned = False
    wanted = amount(quantity)
    offers = []
    chocolate = bool(re.search(r"\b(chocolates?|dairy milk|kitkat|snickers)\b", query, re.I))
    gift = r"\b(gifts?|assorted|hampers?|boxes|box|collections?|truffles?|bites|minis)\b"
    if not wanted:
        return offers
    for store, data in result["stores"].items():
        for row in data.get("rows", []):
            returned = True
            name = str(row["name"])
            if fresh_match(query, name) is False or (not semantic and not matches_name(query, name)):
                continue
            named = True
            if not row["available"]:
                continue
            stocked = True
            pack = amount(row["pack"])
            if wanted[0] == "pack":
                count = int(wanted[1])
            elif wanted[0] == "count":
                if chocolate and not re.search(gift, query, re.I) and re.search(gift, name, re.I):
                    continue
                pieces = pieces_in_listing(name, row["pack"])
                if pack and pack[0] == "count":
                    if chocolate and not pieces and not re.fullmatch(r"\d+\s*[x\u00d7]\s*\d+\s*pcs?", row["pack"], re.I):
                        continue
                    pieces = int(pack[1])
                if not pieces:
                    continue
                if chocolate and int(wanted[1]) % pieces:
                    continue
                count = (int(wanted[1]) + pieces - 1) // pieces
            elif pack and wanted[0] == pack[0]:
                count = int((wanted[1]/pack[1]).to_integral_value(rounding=ROUND_CEILING))
            else:
                continue
            if 1 <= count <= 100:
                offers.append(dict(store=store, name=name, pack=row["pack"], count=count,
                                   price=row["price"]*count, rating=row.get("rating"),
                                   reviews=row.get("reviews"), minutes=row.get("minutes"),
                                   lexical=matches_name(query,name)))
                if wanted[0] == "count":
                    offers[-1].update(piecesPerPack=pieces, totalPieces=pieces*count)
                    offers[-1]["requestedShare"] = float(wanted[1] / (pieces * count))
                elif wanted[0] in ("mass", "volume"):
                    offers[-1]["requestedShare"] = float(wanted[1] / (pack[1] * count))
    if not offers and reasons is not None:
        reasons["reason"] = ("No compatible pack size. Check the listings." if stocked else
                             "Stock unavailable or unconfirmed for matching listings." if named else
                             "No matching product name. Review alternatives." if returned else
                             "No listings returned. Stock unknown.")
    return sorted(offers, key=lambda o: o["price"])


def alternative_packs(query, result, brand=None):
    """Use only related in-stock listings from the existing search, never infer weights."""
    words = product_words(query)
    if not words:
        return []
    options = []
    for store, data in result["stores"].items():
        for row in data.get("rows", []):
            name = str(row["name"])
            tokens = product_words(name)
            if not row["available"] or not amount(row["pack"]):
                continue
            fresh = fresh_match(query, name)
            if fresh is False or (fresh is None and not words <= tokens) or (brand and not product_words(str(brand)) <= tokens):
                continue
            if (tokens-words) & {"powder","paste","sauce","pickle","oil","juice","chips","seasoning",
                                "shampoo","soap","biscuit","soup","mix","granule","flavour","extract"}:
                continue
            if "milk" in words and "dairy milk" not in query.casefold() and "cadbury" in tokens:
                continue
            options.append(dict(name=name,store=store,price=row["price"],count=1,
                                pack=row["pack"],alternative=True))
    return sorted(options,key=lambda o:o["price"])[:5]
