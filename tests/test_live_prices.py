import unittest
from kosha.live import amount, offers_for


class LivePriceTests(unittest.TestCase):
    def test_units(self):
        for a,b in [('1 litre','1000 ml'),('1.5 kg','1500 g'),('2 x 200 g','400 gm'),
                    ('6 eggs','6 pcs'),('2 packets','2 packs')]:
            self.assertEqual(amount(a),amount(b))
        for label in ('unknown','0 g','1 tbsp','1.5 packs'):
            self.assertIsNone(amount(label))

    def test_compare_complete_packs(self):
        def row(name, pack, price, available=True):
            return dict(name=name, pack=pack, price=price, available=available)
        stores = {'zepto':{'rows':[row('Amul Milk','500 ml',3000),
                  row('Amul Milk powder','500 g',1800),row('Amul Milk','1 L',100,False),
                  row('Amul Milk','unknown',10),row('Mother Dairy Milk','1 L',20)]},
                  'blinkit':{'rows':[row('Amul Milk','1 L',6200)]},
                  'instamart':{'error':'timeout'}}
        options=offers_for('Amul Milk','1 L',{'stores':stores})
        self.assertEqual([(o['count'],o['price']) for o in options],[(2,6000),(1,6200)])
        self.assertEqual(offers_for('Amul Milk','750 ml',{'stores':stores})[0]['count'],2)
        self.assertEqual(offers_for('Amul Milk','2 kg',{'stores':stores}),[])
        self.assertEqual(offers_for('Amul Milk','1 pack',{'stores':stores})[0]['price'],10)

    def test_unmatched_reasons(self):
        for name, stock, pack, reason in [('Rice',True,'500 g','name'),
                                         ('Pasta',False,'500 g','Stock'),
                                         ('Pasta',True,'unknown','size')]:
            row=dict(name=name,available=stock,pack=pack,price=100)
            info={}
            offers_for('Pasta','500 g',{'stores':{'test':{'rows':[row]}}},info)
            self.assertIn(reason, info['reason'])

    def test_dairy_milk_by_piece(self):
        def bar(pack, price, suffix=''):
            return dict(name='Cadbury Dairy Milk Chocolate'+suffix,pack=pack,price=price,available=True)
        rows=[bar('24 g',2500),bar('2 x 24 g',4500),bar('48 g',4400,' Pack of 2'),
              bar('24 g x 2',4600),bar('100 g',100,' Gift Box'),bar('200 ml',50,' Shake')]
        result={'stores':{'blinkit':{'rows':rows}}}
        options=offers_for('Dairy Milk','2 pieces',result)
        self.assertEqual([(o['count'],o['price']) for o in options],
                         [(1,4400),(1,4500),(1,4600),(2,5000)])

    def test_loose_produce_has_no_assumed_count(self):
        row=dict(name='Onion',pack='1 kg',price=2500,available=True)
        self.assertEqual(offers_for('Onion','2 pieces',{'stores':{'zepto':{'rows':[row]}}}),[])

    def test_sanitary_pad_screenshot(self):
        from kosha.live import matches_name
        stores = {}
        for store, name, pack, price in [
            ('blinkit','Whisper Choice Ultra Sanitary Pads (XL for Heavy Flow)','10 pcs',7000),
            ('blinkit','Whisper Choice Ultra Sanitary Pads (XL for Heavy Flow)','20 pcs',13100),
            ('zepto','Evereve Comfort Sanitary Pads for Women XL 280 mm','6 pcs',3400),
            ('zepto','Stayfree Secure Nights XXL Sanitary Pads','6 pcs',4900)]:
            stores.setdefault(store,{'rows':[]})['rows'].append(dict(name=name,pack=pack,price=price,available=True))
        offers=offers_for('sanitary pad','1 pack',{'stores':stores})
        self.assertEqual([o['price'] for o in offers if o['price']<10000],[3400,4900,7000])
        self.assertFalse(matches_name('sanitary pad','Sanitary padding'))
        self.assertFalse(matches_name('sanitary pad XL','Sanitary Pads XXL'))
        self.assertTrue(matches_name('sanitary pads','Sanitary Pad'))

    def test_bare_count_and_reviewable_packs(self):
        from kosha.live import alternative_packs
        self.assertEqual(amount('1'), amount('1 piece'))
        for name, qty, pack in [('Onion','1','500 g'),('Garlic','3 pieces','100 g')]:
            rows=[dict(name=name,pack=pack,price=3000,available=True),
                  dict(name=name+' Powder',pack='100 g',price=1000,available=True),
                  dict(name=name,pack=pack,price=2000,available=False)]
            result={'stores':{'zepto':{'rows':rows}}}
            self.assertFalse(offers_for(name,qty,result))
            options=alternative_packs(name,result)
            self.assertEqual([(o['name'],o['pack'],o['price']) for o in options],[(name,pack,3000)])
            self.assertTrue(options[0]['alternative'])
            self.assertFalse(alternative_packs(name,result,'ExampleBrand'))

    def test_compatible_piece_offer(self):
        result={'stores':{'blinkit':{'rows':[dict(name='Onions',pack='2 pcs',price=1200,available=True)]}}}
        self.assertEqual(offers_for('Onion','1',result)[0]['price'],1200)

    def test_five_chocolates(self):
        def row(title, pack, price):
            return dict(name=title, pack=pack, price=price, available=True)
        rows = [row('Sapphire Hazelfill Chocolate Gift Pack', '68 g', 10800),
                row('Chocolate Gift Pack of 5', '68 g', 10800),
                row('Chocolate Box', '5 pcs', 10800),
                row('Chocolate Bar', '20 g', 2500),
                row('Chocolate Pack of 6', '120 g', 9990),
                row('Chocolate Bars', '5 x 20 g', 11000)]
        result = {'stores': {'zepto': {'rows': rows}}}
        for semantic in (True, False):
            offers = offers_for('chocolate', '5 pieces', result, semantic=semantic)
            self.assertEqual([(o['count'],o['totalPieces'],o['price']) for o in offers],
                             [(1,5,11000),(5,5,12500)])
