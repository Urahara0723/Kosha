"""Validate an open shopping plan before showing it or computing a sample quote."""
from .intent import quote, CATALOG


def label(value, limit=90):
    if not isinstance(value, str) or not 1 <= len(value.strip()) <= limit:
        raise ValueError("Incomplete shopping plan. Please try again.")
    return " ".join(value.split())


def labels(values):
    if not isinstance(values, list) or len(values) > 30:
        raise ValueError("Please shorten the list.")
    return [label(v) for v in values]


def shopping_plan(intent):
    if not isinstance(intent, dict):
        raise ValueError("Please describe your shopping request again.")
    if intent.get("question"):
        response = {"question": label(intent["question"], 240)}
        choices = intent.get("choices")
        if isinstance(choices, list) and len(choices)==2:
            yes, no = labels(choices)
            if yes.casefold()!=no.casefold():
                response["choices"] = [yes, no]
        return response
    budget, people = intent.get("budget"), intent.get("people")
    for value, maximum in [(budget, 1000000), (people, 500)]:
        if value is not None and (type(value) is not int or not 1 <= value <= maximum):
            raise ValueError("Check your budget and number of people.")
    owned = labels(intent.get("owned", []))
    constraints = labels(intent.get("constraints", []))
    items = intent.get("items")
    if not isinstance(items, list) or len(items) > 15:
        raise ValueError("Please request up to 15 products.")
    excluded = {x.casefold() for x in owned}
    rows, seen = [], set()
    for item in items:
        if not isinstance(item, dict):
            raise ValueError("Incomplete product. Please retry.")
        name = label(item.get("name"))
        if name.casefold() in excluded:
            continue
        if name.casefold() in seen:
            raise ValueError("Please combine duplicate products into one quantity.")
        seen.add(name.casefold())
        row = dict(name=name, quantity=label(item.get("quantity"), 60))
        if item.get("brand"):
            row["brand"] = label(item["brand"])
        rows.append(row)
    if not rows:
        return {"question": "What else would you like to buy?"}
    result = dict(goal=label(intent.get("goal"), 140), items=rows, owned=owned,
                  constraints=constraints, budget=budget, people=people,
                  language="en-IN")
    if intent.get("preference") in ("balanced","price","value","quality","premium",
                                     "speed","saving","single","brand","health","gift","bulk"):
        result["preference"] = intent["preference"]
    # Only quote exact catalogue names. Never substitute a partial basket.
    if budget and len(rows) == len(items) and not constraints:
        for item in items:
            code = item.get("id")
            if not isinstance(code, str) or code not in CATALOG:
                break
            name = item["name"].casefold().strip()
            base = CATALOG[code][0].casefold()
            if name not in (base, (str(item.get("brand") or "").casefold()+" "+base).strip()):
                break
        else:
            try:
                result["sample"] = quote(intent)
            except ValueError:
                pass
    return {"shopping": result}
