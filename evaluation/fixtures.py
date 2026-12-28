"""Independent catalogue inputs and expected purchase counts. None means reject."""
from kosha.live import offers_for

# (target index, listing title, pack, expected count)
PACKS = {
    'K001': [(0,'Chocolate bar','1 pc',5),(0,'Chocolate gift pack','68 g',None)],
    'K002': [(0,'Cadbury Dairy Milk chocolate bar','1 pc',2),(0,'Fresh milk','1 L',None)],
    'K003': [(0,'Country Delight High Protein Milk','500 ml',2)],
    'K004': [(0,'Amul milk','500 ml',2),(1,'Brown bread','400 g',2)],
    'K005': [(0,'White eggs','6 pcs',2)],
    'K006': [(0,'Potato','500 g',3),(1,'Onion','250 g',1),(2,'Tomato','500 g',1)],
    'K007': [(0,'Mustard Oil','250 ml',5)],
    'K008': [(0,'Rice','500 g',5),(1,'Moong Dal','250 g',3)],
    'K009': [(0,'Bread','400 g',None),(0,'Bread','1 loaf',5)],
    'K010': [(0,'Coriander leaves','100 g',None),(1,'Lemon','200 g',None),
             (0,'Coriander leaves','1 bunch',7),(1,'Lemon','2 pcs',2)],
    'K011': [(0,'Cola','750 ml',2),(0,'Cola','1.5 L',None)],
    'K012': [(0,'Curd','100 g',4),(0,'Curd','400 g',None)],
    'K013': [(0,'XL sanitary pads','10 pcs',1)],
    'K014': [(0,'Diet Coke','1 can',6),(0,'Diet Coke','2 L',None)],
    'K015': [(0,'Cold drink','1 bottle',1)],
    'K016': [(0,'Amul kheer','100 g',1),(1,'Chocolate bar','1 pc',1)],
    'K017': [(0,'Wheat atta','1 kg',5)],
    'K018': [(0,'Peanut butter','1 jar',1)],
    'K019': [(0,'Chips','50 g',3)],
    'K020': [(0,'Toothpaste','100 g',2),(1,'Soft toothbrush','1 pc',3)],
    'K021': [(0,'Wireless earbuds','1 pair',1),(0,'Cotton ear buds','100 pcs',None)],
    'K022': [(0,'Cotton buds','100 pcs',1)],
    'K034': [(0,'Banana','6 pcs',1)],
    'K035': [(0,'Paneer','200 g',2)],
}


def pack_checks(row, check):
    for idx, title, pack, count in PACKS.get(row['scenario'], []):
        query, qty = row['targets'][idx].split(':')
        listing = dict(name=title, pack=pack, available=True, price=1000)
        offers = offers_for(query, qty, {'stores':{'test':{'rows':[listing]}}})
        actual = offers[0]['count'] if offers else None
        prefix = f'{title} / {pack} for {qty}: '
        def describe(n):
            return prefix + ('reject' if n is None else str(n)+' pack(s)')
        check('Pack rejection' if count is None else 'Pack count', describe(count), describe(actual))
