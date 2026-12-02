"""Parse the catering menu PDF text (pdftotext -layout) into seed/menu.json.
Tamil strings are copied byte-for-byte from the source; nothing is translated or corrected."""
import re, json, sys
lines = open(sys.argv[1], encoding='utf-8').read().split('\n')
L = lambda a, b: lines[a-1:b]            # 1-indexed inclusive slice
item_re = re.compile(r'(?:^|\s)(\d+)[.)]\s+(.+?)\s*$')
price_re = re.compile(r'Rs\.\s*([\d,]+)/-')
def parse_numbered(rng, col_split=None):
    items, price = [], None
    for ln in L(*rng):
        p = price_re.search(ln)
        if p: price = int(p.group(1).replace(',', '')); ln = price_re.sub('', ln)
        m = item_re.search(ln)
        if m: items.append(re.sub(r'\s+', ' ', m.group(2)).strip())
    return items, price
def plain(rng, skip=()):
    items, price = [], None
    for ln in L(*rng):
        p = price_re.search(ln)
        if p: price = int(p.group(1).replace(',', '')); continue
        t = re.sub(r'\s+', ' ', ln).strip()
        if t and t not in skip: items.append(t)
    return items, price
# (code, name_ta, category, veg, ranges)
S = [
 ('BF1','காலை டிபன் மெனு - 1','breakfast',(20,34)),
 ('BF2','காலை டிபன் மெனு - 2','breakfast',(36,50)),
 ('BF3','காலை டிபன் மெனு - 3','breakfast',(52,67)),
 ('LN1','Lunch Menu - 1','lunch',(69,95)),
 ('LN2','Lunch Menu - 2','lunch',(97,126)),
 ('ET1','மாலை டிபன் மெனு - 1','evening_tiffin',(128,154)),
 ('ET2','மாலை டிபன் மெனு - 2','evening_tiffin',(156,183)),
 ('DN1','DINNER MENU - 1','dinner',(184,205)),
 ('DN2','DINNER MENU - 2','dinner',(206,230)),
 ('DN3','DINNER MENU - 3','dinner',(231,258)),
 ('DN4','DINNER MENU - 4','dinner',(259,287)),
 ('DN5','DINNER MENU - 5','dinner',(288,326)),
 ('SM1','சீமந்த சாப்பாடு','seemantham',(327,349)),
]
out = {'packages': [], 'snacks': []}
for code, name, cat, rng in S:
    items, price = parse_numbered(rng)
    out['packages'].append(dict(code=code, name_ta=name, category=cat, veg=True, basis='per_plate',
                                price=price, sections=[dict(label=None, headcount=None, items=items)]))
sn, _ = parse_numbered((352, 380))
out['snacks'] = sn
chk, p1 = plain((384, 392), skip={'கேட்டரிங் சர்வீஸ்'})
chk = [c.replace('OUR PRIORITY ', '') for c in chk]
mut, p2 = plain((398, 408), skip={'கேட்டரிங் சர்வீஸ்', 'ஜூஸ்'})
# 'ஜூஸ்' on line 408 belongs to the mutton menu in the PDF layout
mut = mut + ['ஜூஸ்'] if 'ஜூஸ்' not in mut else mut
out['packages'] += [
 dict(code='NV1', name_ta='சிக்கன் பிரியாணி', category='non_veg', veg=False, basis='per_plate', price=p1,
      sections=[dict(label=None, headcount=None, items=chk + ['கேட்டரிங் சர்வீஸ்'])]),
 dict(code='NV2', name_ta='மட்டன் பிரியாணி', category='non_veg', veg=False, basis='per_plate', price=p2,
      sections=[dict(label=None, headcount=None, items=mut[:-1] + ['கேட்டரிங் சர்வீஸ்', 'ஜூஸ்'])]),
]
# Combo packs: two columns; split on column start.
def combo(rng, left_col_max, right_col_min):
    lc, rc = [], []
    for ln in L(*rng):
        m = re.search(r'(\d+)\.\s+', ln)
        # find all numbered tokens with their positions
        for m in re.finditer(r'(\d+)\.\s+(.+?)(?=\s{3,}|$)', ln):
            (lc if m.start() < right_col_min else rc).append((int(m.group(1)), re.sub(r'\s+', ' ', m.group(2)).strip()))
    return lc, rc
def col_items(rng, split):
    night, morn, lunch = [], [], []
    cur = None
    for ln in L(*rng):
        for m in re.finditer(r'(\d+)\.\s+(.+?)(?=\s{3,}|$)', ln):
            n, t = int(m.group(1)), re.sub(r'\s+', ' ', m.group(2)).strip()
            (night if m.start() < split else morn).append((n, t))
    return night, morn
def build(rng_start, rng_end, split, lunch_start_line):
    night, morn = col_items((rng_start, lunch_start_line-1), split)
    lun = []
    for ln in L(lunch_start_line, rng_end):
        for m in re.finditer(r'(\d+)\.\s+(.+?)(?=\s{3,}|$)', ln):
            lun.append((int(m.group(1)), re.sub(r'\s+', ' ', m.group(2)).strip()))
    return [t for _, t in night], [t for _, t in morn], [t for _, t in lun]
n1, m1, l1 = build(411, 460, 40, 436)
n2, m2, l2 = build(474, 514, 40, 495)
# fix: lunch column starts at line 439 (first numbered) in combo 1, line 498 in combo 2; recompute explicitly
def split_combo(lo, hi, lunch_first):
    night, morn, lun = [], [], []
    for i in range(lo, hi+1):
        ln = lines[i-1]
        for m in re.finditer(r'(\d+)\.\s+(.+?)(?=\s{3,}|$)', ln):
            t = re.sub(r'\s+', ' ', m.group(2)).strip()
            if i >= lunch_first and m.start() > 45: lun.append(t)
            elif m.start() > 45: morn.append(t)
            else: night.append(t)
    return night, morn, lun
# combo 1: header at 411, numbered rows 413-459 (lunch column numbers begin 439)
n1, m1, l1 = split_combo(413, 459, 439)
# combo 2: header 474, rows 476-513 (lunch column numbers begin 498)
n2, m2, l2 = split_combo(476, 513, 498)
out['packages'] += [
 dict(code='CB1', name_ta='COMBO PACK - 1', category='combo', veg=True, basis='fixed', price=200000,
      sections=[dict(label='இரவு உணவு - 600 நபர்கள்', headcount=600, items=n1),
                dict(label='காலை உணவு - 250 நபர்கள்', headcount=250, items=m1),
                dict(label='மதிய உணவு - 100 நபர்கள்', headcount=100, items=l1),
                dict(label='சிறப்பு சலுகை', headcount=None, items=['பாப் கார்ன்','பஞ்சு மிட்டாய்','DJ Music (இலவசம்)'])]),
 dict(code='CB2', name_ta='COMBO PACK - 2', category='combo', veg=True, basis='fixed', price=180000,
      sections=[dict(label='இரவு உணவு - 600 நபர்கள்', headcount=600, items=n2),
                dict(label='காலை உணவு - 250 நபர்கள்', headcount=250, items=m2),
                dict(label='மதிய உணவு - 100 நபர்கள்', headcount=100, items=l2),
                dict(label='சிறப்பு சலுகை', headcount=None, items=['பாப் கார்ன்','பஞ்சு மிட்டாய் (இலவசம்)'])]),
]
json.dump(out, open(sys.argv[2], 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
for p in out['packages']:
    print(p['code'], p['price'], [len(s['items']) for s in p['sections']])
print('snacks', len(out['snacks']))
