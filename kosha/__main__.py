import json
import sys
from pathlib import Path

from .planner import plan

request = json.loads(Path(sys.argv[1]).read_text(encoding="utf-8-sig"))
result = plan(request)
for offer in result["basket"]:
    print(f"{offer['item']} | {offer['brand']} | {offer['store']} | INR {offer['price']/100:.2f}")
print(f"Total including fees: INR {result['total']/100:.2f}")
key = "shortfall" if result["shortfall"] else "remaining"
print(f"{key.title()}: INR {result[key]/100:.2f}")
