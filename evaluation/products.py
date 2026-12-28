"""Offline direct name-matching cases, separate from the query benchmark."""
from kosha.live import matches_name

CASES = [
    ('Coriander leaves', 'Dhania Whole', False),
    ('Coriander leaves', 'Whole Coriander Seeds', False),
    ('Coriander leaves', 'Coriander Bunch (Dhaniya Patta)', True),
    ('Coriander leaves', 'Coriander Chutney', False),
    ('Coriander leaves', 'Organic Cilantro', True),
    ('Onion', 'Spring Onion', False),
    ('Potato', 'Potato Wafers', False),
    ('Potato', 'New Potato (Aloo)', True),
    ('Lemon', 'Lemon Dishwash Gel', False),
    ('Dairy Milk', 'Cadbury Dairy Milk Silk Chocolate Bar', True),
    ('Dairy Milk', 'Cadbury Dairy Milk Chocolate Spread', False),
    ('Dairy Milk', 'Dairy Milk Chocolate Cookies', False),
    ('Milk', 'Country Delight High Protein Milk', True),
    ('Milk', 'Amul Milk Powder', False),
    ('Wireless earbuds', 'Bluetooth Wireless Ear Buds', True),
    ('Wireless earbuds', 'Wireless Earbuds Charging Case Only', False),
    ('Wireless earbuds', 'Cotton Ear Buds', False),
    ('Cotton buds', 'Cotton Ear Buds', True),
    ('Sanitary pad', 'Whisper XL Sanitary Pads', True),
    ('Bread loaf', 'Whole Wheat Bread', True),
    ('Bread loaf', 'Bread Crumbs', False),
    ('Peanut butter', 'Crunchy Peanut Butter', True),
    ('Peanut butter', 'Peanut Butter Protein Bars', False),
    ('Amul milk', 'Mother Dairy Toned Milk', False),
]


def evaluate():
    return [dict(query=q, title=t, expected=e, actual=matches_name(q,t)) for q,t,e in CASES]
