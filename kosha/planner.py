"""Choose one approved, quantity-equivalent offer per required line."""
from itertools import combinations


def plan(request):
    budget, fees, items = (request[k] for k in ("budget", "fees", "items"))
    amounts = [budget, *fees.values(), *(o["price"] for line in items for o in line["offers"])]
    if any(type(n) is not int or n < 0 for n in amounts):
        raise ValueError("Expected nonnegative integer paise")
    if not items or not 1 <= len(fees) <= 3:
        raise ValueError("Supply a shopping list and one to three stores")
    choices = []
    for line in items:
        valid = [o for o in line["offers"] if o["store"] in fees
                 and o.get("available") is True
                 and (not line.get("brand") or o["brand"] == line["brand"])]
        if not valid:
            raise ValueError(f"No eligible offer for {line['item']}")
        choices.append(valid)

    def cost(cart):
        stores = {o["store"] for o in cart}
        return sum(o["price"] for o in cart) + sum(fees[s] for s in stores)

    carts = []
    for size in range(1, len(fees) + 1):
        for stores in combinations(fees, size):
            cart = [min((o for o in line if o["store"] in stores),
                        key=lambda o: o["price"], default=None) for line in choices]
            if None not in cart:
                carts.append(cart)
    best = min(carts, key=lambda c: (cost(c), len({o["store"] for o in c})))
    total = cost(best)
    return {"total": total, "shortfall": max(0, total - budget),
            "remaining": max(0, budget - total),
            "basket": [{"item": line["item"], **o} for line, o in zip(items, best)]}
