"""Conservative brand normalization shared by retrieval and offer filtering."""
import re


def canonical(text):
    text = re.sub(r"\b(?:right|rite)[ -]?bite\b", "RiteBite", text, flags=re.I)
    return re.sub(r"\bsuper[ -]?you\b", "SuperYou", text, flags=re.I)


def contains_brand(name, brand):
    words = re.findall(r"[^\W_]+", canonical(brand).casefold())
    if not words:
        return False
    # Allow punctuation/space variations but not substring matches.
    return bool(re.search(r"(?<!\w)" + r"[\W_]*".join(map(re.escape, words)) + r"(?!\w)",
                          canonical(name).casefold()))


def search_label(name, brand=None):
    name = canonical(name)
    if not brand:
        return name
    brand = canonical(brand)
    while name.casefold().startswith(brand.casefold()+' ') and contains_brand(name[len(brand):],brand):
        name = name[len(brand):].strip()
    return name if contains_brand(name,brand) else f"{brand} {name}"


def brand_change(plan, message):
    """Resolve a single, explicit brand contrast, never infer an unrelated edit."""
    m = re.fullmatch(
        r"(?:help me buy|i want|buy|get me|find|show me|i need|please get)\s+(?:the |a )?"
        r"(protein bars?|energy bars?|chocolate bars?|biscuits?|oats|milk|bread|paneer|curd)"
        r"\s+(?:of|from|by)\s+([a-z][a-z -]{0,34}?)\s*,?\s+(?:and not|not|instead of|but not)\s+"
        r"([a-z][a-z -]{0,34})[.!?]*", canonical(message.strip()), re.I)
    if not m:
        return None
    product, brand, exclude = (x.strip() for x in m.groups())
    return propose_brand(plan, product, brand, exclude)


def propose_brand(plan, product, brand, exclude):
    """Validate a single-line action before allowing the UI to propose it."""
    if not all(isinstance(x, str) and re.fullmatch(r"[\w][\w .&'’-]{0,49}",x) for x in (product,brand,exclude)):
        return None
    product, brand, exclude = (canonical(x.strip()) for x in (product,brand,exclude))
    if any(re.search(r"\b(?:and|or|not|remove|add|except|with|without)\b", x, re.I)
           for x in (brand,exclude)) or brand.casefold()==exclude.casefold():
        return None
    term = product.casefold().rstrip('s')
    hits = [i for i,x in enumerate(plan['items']) if re.search(
        r"\b"+re.escape(term)+r"s?\b", x['name'], re.I)]
    if not term or len(hits)!=1:
        return None
    index = hits[0]
    old = plan['items'][index]
    # Preserve size and all other items. Complex variants go to the model.
    remainder = re.sub(r"\b"+re.escape(term)+r"s?\b", "", canonical(old['name']), flags=re.I).strip()
    if remainder and remainder.casefold() not in {exclude.casefold(),brand.casefold(),canonical(old.get('brand') or '').casefold()}:
        return None
    if old.get("excludeVariant") and canonical(old["excludeVariant"]).casefold()!=exclude.casefold():
        return None
    category = product.title()
    item = dict(old, name=search_label(category,brand), brand=brand, excludeVariant=exclude)
    updated = [*plan['items']]
    updated[index] = item
    return dict(shopping=dict(plan,items=updated), tokens=0, language="en-IN",
                change=dict(index=index, category=category, brand=brand, exclude=exclude))
