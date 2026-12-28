"""Compare in-stock listings for one requested quantity. Prices in paise."""
import re
from .brands import canonical, contains_brand
from decimal import Decimal, ROUND_CEILING

CONTAINERS = ("loaf", "jar", "bottle", "can", "pair", "cup", "tube", "carton")
UNITS = {
    **{unit: (unit, 1) for unit in CONTAINERS},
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
    s = re.sub(r"loaves\b", "loaf", s)
    s = re.sub(r"(bottle|can|jar|pair|cup|tube|carton)s\b", r"\1", s)
    match = re.fullmatch(r"(?:(\d+)\s*[x\u00d7]\s*)?(\d+(?:\.\d+)?)\s*(kg|g|ml|l|pc|pack|bunch|loaf|bottle|jar|can|pair|cup|tube|carton)", s)
    if not match or len(s)>48:
        return None
    multiple, number, unit = match.groups()
    kind, scale = UNITS[unit]
    size = Decimal(number)*scale*int(multiple or 1)
    if size <= 0 or (kind not in ("mass","volume") and size != int(size)):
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
    if query == "Coriander Leaves" and re.search(r"\bwhole\b", title) and not re.search(r"\b(leaves|leaf|bunch|patta)\b", title):
        return False
    return not re.search(r"\b(chutney|tea|premix|wafers?|dishwash(?:ing)?|gel|seeds?|powder|masala|paste|juice|sauce|chips?|fries|frozen|pickle|oil|"
                         r"dried|dry|flavou?r|soap|drink|mint|ketchup|puree|soup|mix|dehydrated|"
                         r"candy|syrup|snacks?|biscuits?|seasoning|extract|cleaner|detergent|"
                         r"sweet potato|spring onion|sir[kc]a|ginger garlic)\b", title)


def incompatible_product(query, name):
    """Reject clear derivatives even when a semantic ranker is available."""
    words = product_words(query)
    extra = product_words(name) - words
    # Reject derivatives before either lexical or model-assisted ranking.
    if "water" in words and ("bottle" in words or "drinking" in words or "packaged" in words):
        reusable = {"reusable", "steel", "insulated", "sipper", "flask", "thermos", "school", "leakproof"}
        if not words & reusable and extra & {"coconut", "tonic", "rose", "flavoured", "empty", "soda", "sparkling", "dispenser", "filter", "cleaner"}:
            return True
        if not words & reusable and (extra & reusable or {"leak","proof"} <= extra):
            return True
        if words & reusable and extra & {"packaged", "mineral", "purified"}:
            return True
    soda = words & {"fanta", "sprite", "pepsi", "coke", "mirinda", "limca"}
    if soda and not soda <= product_words(name):
        return True
    if soda and extra & {"zero", "diet", "syrup", "powder", "candy", "opener"}:
        return True
    if {"protein", "bar"} <= words and extra & {"powder","shake","drink","milk","cookie","granola","spread","cereal"}:
        return True
    if words == {"sugar"} and extra & {"free", "sweetener", "substitute"}:
        return True
    if "curd" in words and extra & {"sweet", "sweetened", "flavored", "flavoured"}:
        return True
    if "toothbrush" in words and extra & {"head", "replacement", "holder", "case"}:
        return True
    produce = {"apple", "orange", "strawberry", "mango", "pineapple", "banana", "grape",
               "mint", "pomegranate", "papaya", "guava", "blueberry", "watermelon"}
    if words & produce and not words & {"juice", "jam", "candy", "syrup", "flavour", "drink", "puree"}:
        if extra & {"juice", "jam", "candy", "syrup", "jelly", "flavour", "flavoured", "flavored", "squash", "puree"}:
            return True
    if {"water", "juice", "drink"} & words and extra & {"shampoo", "soap", "conditioner", "serum"}:
        return True
    if {"dairy", "milk"} <= words or {"peanut", "butter"} <= words:
        if extra & {"spread", "cookie", "biscuit", "shake", "cake", "syrup"}:
            return True
        if "peanut" in words and "bar" in extra:
            return True
    if "bread" in words and extra & {"crumb", "breadcrumb", "crouton"}:
        return True
    if "earbud" in words or {"ear","bud"} <= words:
        if "cotton" in extra:
            return True
        if extra & {"cover", "sleeve", "protector"} or re.search(
                r"\b(case only|case for|replacement case)\b", name.casefold()) and "case" not in words:
            return "case" not in words and "cover" not in words
    return False


def listing_words(query, name):
    def fold(text):
        # Map whole grocery names on both sides. Leave other brand and variant words intact.
        text = canonical(text).casefold()
        for pattern, replacement in (
            (r"whole wheat (?:atta|flour)|atta", "whole wheat flour"),
            (r"jeera|zira", "cumin"), (r"elaichi|ilaychi", "cardamom"),
            (r"kala chana|black chickpeas?", "black chickpea"),
            (r"groundnut oil|peanut oil", "groundnut oil"),
            (r"turmeric|haldi", "turmeric"), (r"besan|gram flour", "gram flour"),
        ):
            text = re.sub(r"\b(?:"+pattern+r")\b",replacement,text)
        if "cotton" not in product_words(text):
            text = re.sub(r"\bear\s+buds?\b", "earbud", text)
        return product_words(text)
    words = fold(query)
    if "bread" in words:
        words.discard("loaf")
    if "water" in words and words & {"drinking","packaged","bottle"} and not words & {"reusable","steel","insulated"}:
        words -= {"packaged","drinking","bottle"}
    if words & {"fanta", "sprite", "pepsi", "coke", "mirinda", "limca"}:
        words -= {"bottle","soft","drink"}
    return words, fold(name)


def matches_name(query, name):
    fresh = fresh_match(query, name)
    if fresh is not None:
        return fresh
    if incompatible_product(query, str(name)):
        return False
    words, tokens = listing_words(query, str(name))
    if not words or not words <= tokens:
        return False
    if words & {"fanta", "sprite", "pepsi", "coke", "mirinda", "limca"}:
        return not (tokens-words) & {"candy","powder","syrup","cake","opener","flavouring"}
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
    # A user-specified multipack constrains the individual size, not just the total.
    split = re.fullmatch(r"(\d+)\s*[x\u00d7]\s*(.+)", str(quantity).strip(), re.I)
    chocolate = bool(re.search(r"\b(chocolates?|dairy milk|kitkat|snickers)\b", query, re.I))
    gift = r"\b(gifts?|assorted|hampers?|boxes|box|collections?|truffles?|bites|minis)\b"
    if not wanted:
        return offers
    for store, data in result["stores"].items():
        for row in data.get("rows", []):
            returned = True
            name = str(row["name"])
            if incompatible_product(query, name) or fresh_match(query, name) is False or (not semantic and not matches_name(query, name)):
                continue
            named = True
            if not row["available"]:
                continue
            stocked = True
            pack = amount(row["pack"])
            if split:
                bundle = re.fullmatch(r"(\d+)\s*[x\u00d7]\s*(.+)", str(row["pack"]).strip(), re.I)
                per_pack = amount(bundle[2] if bundle else row["pack"])
                bundle_count = int(bundle[1]) if bundle else 1
                if (not pack or not per_pack or per_pack != amount(split[2])
                        or not bundle_count or int(split[1]) % bundle_count):
                    continue
            if wanted[0] == "bottle" and pack and pack[0] == "volume":
                # Volume alone cannot distinguish cans from bottles. Require
                # explicit bottle or PET evidence and a single or counted bundle.
                title = name.casefold()
                if not re.search(r"\b(?:pet|bottles?)\b", title) or re.search(
                        r"\b(?:cans?|tins?|pouch|carton|refill|opener|syrup|concentrate|empty)\b", title):
                    continue
                label = str(row["pack"]).strip()
                multi = re.match(r"^(\d+)\s*[x×]", label, re.I)
                bundle_size = int(multi[1]) if multi else 1
                if not multi and re.search(r"\b(?:combo|multipack|pack of|bundle|bottles)\b", title):
                    continue
                if int(wanted[1]) % bundle_size:
                    continue
                count = int(wanted[1]) // bundle_size
            elif wanted[0] == "pack":
                count = int(split[1]) // bundle_count if split else int(wanted[1])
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
            if incompatible_product(query, name):
                continue
            words, tokens = listing_words(query, name)
            if not row["available"] or not amount(row["pack"]):
                continue
            fresh = fresh_match(query, name)
            if fresh is False or (fresh is None and not words <= tokens) or (brand and not contains_brand(name,str(brand))):
                continue
            if (tokens-words) & {"powder","paste","sauce","pickle","oil","juice","chips","seasoning",
                                "shampoo","soap","biscuit","soup","mix","granule","flavour","extract"}:
                continue
            if "milk" in words and "dairy milk" not in query.casefold() and "cadbury" in tokens:
                continue
            options.append(dict(name=name,store=store,price=row["price"],count=1,
                                pack=row["pack"],alternative=True))
    return sorted(options,key=lambda o:o["price"])[:5]
