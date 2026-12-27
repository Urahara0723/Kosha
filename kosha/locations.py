"""Approximate service areas using PIN centres, never numeric PIN proximity."""
from functools import lru_cache
from math import radians, sin, cos, asin, sqrt
from pathlib import Path
import re

RADIUS_KM = 10


@lru_cache(maxsize=1)
def points():
    with Path(__file__).with_name("pins.csv").open(encoding="ascii") as data:
        return {pin: (float(lat), float(lon)) for pin, lat, lon in
                (line.strip().split(",") for line in data)}


def validate_pin(pin):
    if not isinstance(pin, str) or not re.fullmatch("[1-9][0-9]{5}", pin) or pin not in points():
        raise ValueError("Enter an Indian six-digit PIN in our directory.")


def distance(a, b):
    y, x = map(radians, a)
    v, u = map(radians, b)
    h = sin((y-v)/2)**2 + cos(y)*cos(v)*sin((x-u)/2)**2
    return 12742 * asin(sqrt(h))


def coverage(parameters):
    options = parameters["pincode"]
    if options.get("options_truncated") or not options.get("options"):
        raise ValueError("Incomplete coverage directory")
    return {str(o["value"]): o["parent"] for o in options["options"] if o.get("parent")}


def resolve(pin, cities):
    if pin in cities:
        return dict(pin=pin, city=cities[pin], km=0)
    coords = points()
    nearest = min(((distance(coords[pin], coords[k]), k) for k in cities if k in coords),
                  default=None)
    if nearest and nearest[0] <= RADIUS_KM:
        km, other = nearest
        return dict(pin=other, city=cities[other], km=round(km, 1))
    return None
