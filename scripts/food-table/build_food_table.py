"""
Builds src/data/foodTable.ts: the foods the chat can log, with nutrition per 100 g
from USDA FoodData Central (public domain, CC0), plus Indian names and portions.

Usage (USDA CSV downloads from https://fdc.nal.usda.gov/download-datasets):
  python3 -I scripts/food-table/build_food_table.py <usda-dir> src/data/foodTable.ts
where <usda-dir> holds the unzipped "SR Legacy" (2018-04) and "FNDDS" (2024-10-31) CSV folders
as <usda-dir>/sr/<folder> and <usda-dir>/fndds/<folder>.

Each FOOD gives: a key, the name shown in the app, the USDA food id, the words people use
for it, and portion weights in grams that USDA doesn't provide (or that differ in India).
USDA portion weights (cup, tbsp, slice, piece, serving) are read from the data when present.
"""
import csv
import json
import os
import re
import sys

usda_dir, out_path = sys.argv[1], sys.argv[2]
csv.field_size_limit(10_000_000)

# fdc id, shown name, aliases, portion overrides (grams), optional grams per ml for liquids
FOODS = [
    # ── Grains and breads ──
    ('rice_cooked', 168878, 'White rice, cooked', ['rice', 'white rice', 'cooked rice', 'boiled rice', 'steamed rice', 'chawal', 'bhaat', 'bhat', 'basmati rice', 'plain rice'], {'katori': 150, 'plate': 250, 'serving': 158}),
    ('rice_raw', 168877, 'White rice, uncooked', ['raw rice', 'uncooked rice', 'dry rice'], {}),
    ('roti', 174075, 'Roti / chapati (whole wheat)', ['roti', 'chapati', 'chapatti', 'phulka', 'fulka', 'rotli', 'tawa roti', 'wheat roti', 'atta roti'], {'piece': 40}),
    ('naan', 171845, 'Naan', ['naan', 'nan', 'butter naan', 'plain naan'], {'piece': 90}),
    ('paratha', 174076, 'Paratha (plain)', ['paratha', 'parantha', 'plain paratha'], {'piece': 79}),
    ('puri', 2707714, 'Puri', ['puri', 'poori', 'luchi'], {'piece': 36}),
    ('bread_white', 174924, 'White bread', ['bread', 'white bread', 'bread slice', 'toast'], {'slice': 29}),
    ('bread_brown', 172688, 'Brown bread (whole wheat)', ['brown bread', 'whole wheat bread', 'atta bread', 'multigrain bread'], {'slice': 32}),
    ('oats_cooked', 173905, 'Oats porridge (cooked with water)', ['oats', 'oatmeal', 'oats porridge', 'cooked oats', 'porridge'], {'katori': 150}),
    ('corn_flakes', 2708453, 'Corn flakes', ['corn flakes', 'cornflakes', 'cereal'], {}),
    ('idli', 2708346, 'Idli', ['idli', 'idly', 'idlis'], {'piece': 38}),
    ('dosa', 2708347, 'Dosa (plain)', ['dosa', 'plain dosa', 'dosai', 'sada dosa'], {'piece': 80}),
    ('masala_dosa', 2709129, 'Masala dosa', ['masala dosa', 'filled dosa', 'stuffed dosa'], {'piece': 267}),
    ('upma', 2709128, 'Upma', ['upma', 'uppittu', 'rava upma'], {'katori': 150}),
    ('pasta', 169751, 'Pasta, cooked', ['pasta', 'spaghetti', 'macaroni', 'penne'], {'katori': 150, 'plate': 250}),
    ('atta', 168893, 'Whole wheat flour (atta)', ['atta', 'wheat flour', 'whole wheat flour'], {}),
    ('suji', 169715, 'Semolina (suji / rava), dry', ['suji', 'sooji', 'semolina', 'rava'], {}),

    # ── Dals and pulses ──
    ('dal', 2707427, 'Dal (cooked)', ['dal', 'daal', 'dhal', 'dal tadka', 'dal fry', 'yellow dal', 'toor dal', 'arhar dal', 'moong dal', 'masoor dal', 'chana dal', 'lentil curry', 'dal curry'], {'katori': 150, 'serving': 150}),
    ('lentils_boiled', 172421, 'Lentils, boiled', ['boiled lentils', 'lentils', 'masoor', 'boiled masoor'], {'katori': 150}),
    ('chickpeas', 173757, 'Chickpeas (chana), boiled', ['chickpeas', 'chana', 'kabuli chana', 'garbanzo', 'boiled chana', 'chole chana'], {'katori': 150}),
    ('kidney_beans', 175194, 'Kidney beans (rajma), boiled', ['kidney beans', 'boiled rajma', 'rajma beans'], {'katori': 150}),
    ('mung_beans', 174257, 'Whole moong (green gram), boiled', ['whole moong', 'green gram', 'mung beans', 'moong beans', 'sabut moong'], {'katori': 150}),
    ('toor', 172437, 'Toor (pigeon peas), boiled', ['pigeon peas', 'toor', 'arhar', 'tuvar'], {'katori': 150}),
    ('sprouts', 169957, 'Moong sprouts', ['sprouts', 'moong sprouts', 'sprouted moong', 'bean sprouts'], {'katori': 100}),
    ('tofu', 172475, 'Tofu (firm)', ['tofu'], {}),
    ('soy_chunks', 2707451, 'Soya chunks, dry', ['soya chunks', 'soy chunks', 'nutrela', 'soya bean chunks'], {}),

    # ── Dairy ──
    ('milk', 171265, 'Milk, whole', ['milk', 'whole milk', 'full cream milk', 'doodh', 'dudh', 'full fat milk'], {'glass': 250, 'cup': 244}, 1.03),
    ('milk_toned', 171267, 'Milk, toned (2% fat)', ['toned milk', 'low fat milk', '2% milk', 'double toned milk', 'skimmed milk'], {'glass': 250, 'cup': 244}, 1.03),
    ('curd', 171284, 'Curd / dahi (whole milk)', ['curd', 'dahi', 'doi', 'yogurt', 'yoghurt', 'plain curd', 'plain yogurt'], {'katori': 150, 'cup': 245}),
    ('greek_yogurt', 171304, 'Greek yogurt / hung curd', ['greek yogurt', 'hung curd'], {'katori': 150, 'cup': 245}),
    ('paneer', 2705740, 'Paneer', ['paneer', 'cottage cheese', 'chhena'], {'piece': 25, 'katori': 120, 'serving': 100}),
    ('palak_paneer', 2709631, 'Palak paneer', ['palak paneer', 'saag paneer'], {'katori': 150}),
    ('buttermilk', 172225, 'Buttermilk', ['buttermilk'], {'glass': 250}, 1.03),
    ('cheese', 170899, 'Cheese (cheddar)', ['cheese', 'cheddar', 'cheese slice'], {'slice': 20}),
    ('butter', 173410, 'Butter', ['butter', 'makhan'], {'tsp': 4.7}),
    ('ghee', 171314, 'Ghee', ['ghee', 'clarified butter'], {'tbsp': 13, 'tsp': 4.3}),
    ('cream', 170859, 'Cream (heavy)', ['cream', 'malai', 'fresh cream'], {}),
    ('ice_cream', 167575, 'Ice cream, vanilla', ['ice cream', 'vanilla ice cream'], {'scoop': 66}),
    ('whey', 173180, 'Whey protein powder', ['whey', 'whey protein', 'protein powder'], {'scoop': 32}),

    # ── Eggs, meat and fish ──
    ('egg_boiled', 173424, 'Egg, boiled', ['egg', 'eggs', 'boiled egg', 'anda', 'dim', 'hard boiled egg', 'ubla anda'], {'piece': 50}),
    ('omelette', 172185, 'Omelette', ['omelette', 'omelet', 'masala omelette'], {'piece': 120}),
    ('egg_scrambled', 172187, 'Scrambled egg / egg bhurji', ['scrambled egg', 'scrambled eggs', 'egg bhurji', 'anda bhurji', 'bhurji'], {'piece': 61}),
    ('egg_fried', 173423, 'Fried egg', ['fried egg', 'egg fry', 'half fry', 'sunny side up'], {'piece': 46}),
    ('chicken_breast', 171477, 'Chicken breast, cooked', ['chicken breast', 'grilled chicken', 'boiled chicken', 'chicken'], {'serving': 100, 'katori': 120}),
    ('chicken_thigh', 172388, 'Chicken thigh, cooked', ['chicken thigh', 'chicken leg'], {'serving': 100}),
    ('chicken_curry', 2706437, 'Chicken curry', ['chicken curry', 'chicken masala', 'chicken gravy', 'murgir jhol', 'murgi'], {'katori': 150}),
    ('biryani_chicken', 2706538, 'Chicken biryani', ['chicken biryani', 'biryani'], {'plate': 300, 'katori': 200}),
    ('biryani_meat', 2706490, 'Mutton biryani', ['mutton biryani', 'meat biryani', 'lamb biryani'], {'plate': 300, 'katori': 200}),
    ('biryani_veg', 2708985, 'Veg biryani', ['veg biryani', 'vegetable biryani', 'veg pulao', 'pulao'], {'plate': 300, 'katori': 200}),
    ('goat', 175304, 'Mutton (goat), cooked', ['mutton', 'goat meat', 'goat'], {'serving': 100, 'katori': 120}),
    ('fish', 174185, 'Fish (rohu / katla, carp), cooked', ['fish', 'rohu', 'katla', 'carp', 'rui', 'rui maach', 'maach', 'machli'], {'piece': 75, 'serving': 100}),
    ('hilsa', 174243, 'Hilsa (ilish), cooked', ['hilsa', 'ilish', 'shad'], {'piece': 75}),
    ('fish_curry', 2706460, 'Fish curry', ['fish curry', 'macher jhol', 'maacher jhol', 'fish gravy', 'machli curry'], {'katori': 150}),
    ('prawns', 175180, 'Prawns / shrimp, cooked', ['prawns', 'prawn', 'shrimp', 'chingri'], {'serving': 85}),
    ('salmon', 175168, 'Salmon, cooked', ['salmon'], {'serving': 100}),
    ('tuna', 171986, 'Tuna, canned in water', ['tuna', 'canned tuna'], {'serving': 85}),

    # ── Vegetables and veg dishes ──
    ('veg_curry', 2710067, 'Mixed vegetable curry (sabzi)', ['sabzi', 'sabji', 'subzi', 'mixed veg', 'mixed vegetable', 'veg curry', 'vegetable curry', 'tarkari', 'torkari', 'curry'], {'katori': 150}),
    ('potato', 170114, 'Potato, boiled', ['potato', 'potatoes', 'aloo', 'alu', 'boiled potato', 'boiled aloo'], {'piece': 136}),
    ('sweet_potato', 169307, 'Sweet potato, cooked', ['sweet potato', 'shakarkandi', 'ranga alu'], {'piece': 130}),
    ('spinach', 168463, 'Spinach, cooked', ['spinach', 'palak', 'palong'], {'katori': 150}),
    ('okra', 169261, 'Okra (bhindi), cooked', ['okra', 'bhindi', 'ladyfinger', 'dherosh'], {'katori': 150}),
    ('brinjal', 169229, 'Brinjal (baingan), cooked', ['brinjal', 'baingan', 'eggplant', 'begun', 'aubergine'], {'katori': 150}),
    ('cauliflower', 170397, 'Cauliflower, cooked', ['cauliflower', 'gobi', 'phool gobi', 'phulkopi'], {'katori': 150}),
    ('cabbage', 169976, 'Cabbage, cooked', ['cabbage', 'patta gobi', 'bandhakopi'], {'katori': 150}),
    ('peas', 170420, 'Green peas, cooked', ['peas', 'matar', 'green peas', 'motorshuti'], {'katori': 150}),
    ('carrot', 170393, 'Carrot, raw', ['carrot', 'carrots', 'gajar'], {'piece': 61}),
    ('cucumber', 169225, 'Cucumber, raw', ['cucumber', 'kheera', 'khira', 'shosha'], {'piece': 200}),
    ('tomato', 170457, 'Tomato, raw', ['tomato', 'tomatoes', 'tamatar'], {'piece': 123}),
    ('onion', 170000, 'Onion, raw', ['onion', 'onions', 'pyaz', 'pyaaz'], {'piece': 110}),
    ('samosa', 2708730, 'Samosa', ['samosa', 'samosas', 'singara', 'shingara'], {'piece': 100}),
    ('pakora', 2710066, 'Pakora', ['pakora', 'pakoda', 'pakoras', 'bhajiya', 'bhaji', 'fritter'], {'piece': 12}),
    ('vada', 2709130, 'Vada', ['vada', 'medu vada', 'vadai', 'wada'], {}),
    ('ladoo', 2710351, 'Ladoo', ['ladoo', 'laddu', 'laddoo', 'besan ladoo'], {}),

    # ── Fruit ──
    ('banana', 173944, 'Banana', ['banana', 'bananas', 'kela', 'kola'], {'piece': 118}),
    ('apple', 168202, 'Apple', ['apple', 'apples', 'seb'], {'piece': 180}),
    ('orange', 169097, 'Orange', ['orange', 'oranges', 'santra', 'kamla'], {'piece': 131}),
    ('mango', 169910, 'Mango', ['mango', 'mangoes', 'aam'], {'piece': 200}),
    ('papaya', 169926, 'Papaya', ['papaya', 'papita', 'pepe'], {'katori': 145}),
    ('guava', 173044, 'Guava', ['guava', 'amrud', 'amrood', 'peyara'], {'piece': 55}),
    ('watermelon', 167765, 'Watermelon', ['watermelon', 'tarbooj', 'tarmuj'], {'katori': 150}),
    ('grapes', 174683, 'Grapes', ['grapes', 'angoor'], {'katori': 150}),
    ('pomegranate', 169134, 'Pomegranate', ['pomegranate', 'anar', 'bedana', 'dalim'], {'piece': 280}),
    ('pineapple', 169124, 'Pineapple', ['pineapple', 'ananas'], {'katori': 150}),
    ('jackfruit', 174687, 'Jackfruit', ['jackfruit', 'kathal', 'kanthal'], {'katori': 150}),
    ('dates', 168191, 'Dates', ['dates', 'date', 'khajoor', 'khejur'], {'piece': 24}),
    ('coconut', 170169, 'Coconut, fresh', ['coconut', 'nariyal', 'narkel', 'fresh coconut'], {}),
    ('coconut_water', 170174, 'Coconut water', ['coconut water', 'daab', 'nariyal pani', 'tender coconut'], {'glass': 240}, 1.0),

    # ── Nuts and seeds ──
    ('almonds', 170567, 'Almonds', ['almonds', 'almond', 'badam'], {'piece': 1.2, 'handful': 28}),
    ('cashews', 170162, 'Cashews', ['cashews', 'cashew', 'kaju'], {'piece': 1.5, 'handful': 28}),
    ('walnuts', 170187, 'Walnuts', ['walnuts', 'walnut', 'akhrot'], {'piece': 4, 'handful': 28}),
    ('peanuts', 173806, 'Peanuts, roasted', ['peanuts', 'peanut', 'moongphali', 'mungfali', 'groundnuts', 'china badam'], {'handful': 28}),
    ('peanut_butter', 172470, 'Peanut butter', ['peanut butter'], {}),

    # ── Snacks, sweets and fast food ──
    ('marie_biscuit', 171867, 'Marie biscuit', ['marie biscuit', 'marie', 'biscuit', 'biscuits', 'cookie'], {'piece': 5.6}),
    ('chips', 169677, 'Potato chips', ['chips', 'potato chips', 'wafers', 'crisps'], {'packet': 28}),
    ('popcorn', 167959, 'Popcorn (air-popped)', ['popcorn'], {}),
    ('pizza', 170317, 'Pizza, cheese', ['pizza', 'cheese pizza', 'margherita'], {'slice': 100}),
    ('burger', 170693, 'Burger', ['burger', 'hamburger'], {'piece': 110}),
    ('dark_chocolate', 170273, 'Dark chocolate', ['dark chocolate', 'chocolate'], {'piece': 10}),

    # ── Sugar, oils and drinks ──
    ('sugar', 169655, 'Sugar', ['sugar', 'chini', 'cheeni'], {'tbsp': 12.6}),
    ('honey', 169640, 'Honey', ['honey', 'shahad', 'madhu'], {'tsp': 7}),
    ('oil', 171411, 'Cooking oil', ['oil', 'cooking oil', 'refined oil', 'soybean oil', 'sunflower oil', 'vegetable oil'], {}),
    ('mustard_oil', 172337, 'Mustard oil', ['mustard oil', 'sarson oil', 'sorsher tel'], {'tsp': 4.7}),
    ('black_coffee', 171890, 'Black coffee', ['black coffee', 'coffee'], {'cup': 240}, 1.0),
    ('orange_juice', 169098, 'Orange juice', ['orange juice', 'juice'], {'glass': 250}, 1.04),
    ('cola', 174852, 'Cola / soft drink', ['coke', 'cola', 'pepsi', 'soft drink', 'soda'], {'glass': 250, 'can': 330}, 1.04),
]

UNIT_PATTERNS = [
    ('cup', r'^1 cup\b'),
    ('tbsp', r'^1 (tbsp|tablespoon)\b'),
    ('tsp', r'^1 (tsp|teaspoon)\b'),
    ('slice', r'^1 slice\b'),
    ('piece', r'^1 (medium|piece|item|regular|roti|puri|date|samosa|pakora|potato|fillet|large)\b'),
]


def folder(prefix):
    root = os.path.join(usda_dir, prefix)
    return os.path.join(root, os.listdir(root)[0])


def load():
    wanted = {food[1] for food in FOODS}
    nutrients = {'1008': 'kcal', '1003': 'protein', '1005': 'carbs', '1004': 'fat', '1079': 'fibre',
                 '208': 'kcal', '203': 'protein', '205': 'carbs', '204': 'fat', '291': 'fibre'}
    found = {}
    for dataset, label in (('sr', 'USDA SR Legacy'), ('fndds', 'USDA FNDDS 2021-2023')):
        path = folder(dataset)
        with open(os.path.join(path, 'food.csv'), newline='') as f:
            for row in csv.DictReader(f):
                fid = int(row['fdc_id'])
                if fid in wanted:
                    found[fid] = {'usda': row['description'], 'source': f'{label}, FDC {fid}', 'per100': {}, 'portions': []}
        with open(os.path.join(path, 'food_nutrient.csv'), newline='') as f:
            for row in csv.DictReader(f):
                food = found.get(int(row['fdc_id']))
                key = nutrients.get(row['nutrient_id'])
                if food and key and row['amount']:
                    food['per100'][key] = round(float(row['amount']), 2)
        with open(os.path.join(path, 'food_portion.csv'), newline='') as f:
            for row in csv.DictReader(f):
                food = found.get(int(row['fdc_id']))
                if not food or not row['gram_weight']:
                    continue
                parts = [row.get('amount', ''), row.get('modifier', ''), row.get('portion_description', '')]
                # FNDDS modifiers start with a numeric portion code; "90000" means a typical serving.
                text = ' '.join(p for p in parts if p and p != 'Quantity not specified').strip()
                if re.fullmatch(r'\d+(\.\d+)?\s+90000', text) or text == '90000':
                    food['portions'].append(('serving', float(row['gram_weight'])))
                    continue
                # Drop the numeric portion code: "10205 1 cup" -> "1 cup".
                text = re.sub(r'^(?:\d+(?:\.\d+)?\s+)?\d{4,5}\s+', '', text).lower()
                food['portions'].append((text, float(row['gram_weight'])))
    return found


def main():
    found = load()
    missing = [f for f in FOODS if f[1] not in found]
    if missing:
        sys.exit(f'Missing USDA foods: {[m[0] for m in missing]}')

    entries = []
    for spec in FOODS:
        key, fid, name, aliases, overrides = spec[:5]
        ml_to_g = spec[5] if len(spec) > 5 else None
        data = found[fid]
        per100 = data['per100']
        for nutrient in ('kcal', 'protein', 'carbs', 'fat'):
            if nutrient not in per100:
                sys.exit(f'{key}: USDA food {fid} has no {nutrient}')
        portions = {}
        for label, grams in data['portions']:
            if label == 'serving':
                portions.setdefault('serving', grams)
                continue
            for unit, pattern in UNIT_PATTERNS:
                if unit not in portions and re.search(pattern, label):
                    portions[unit] = grams
        portions.update(overrides)
        entry = {
            'key': key,
            'name': name,
            'usda': data['usda'],
            'source': data['source'],
            'per100g': {k: per100.get(k, 0) for k in ('kcal', 'protein', 'carbs', 'fat', 'fibre')},
            'aliases': aliases,
            'portions': {u: round(g, 1) for u, g in sorted(portions.items())},
        }
        if ml_to_g:
            entry['mlToG'] = ml_to_g
        entries.append(entry)

    header = (
        '// Generated by scripts/food-table/build_food_table.py. Do not edit by hand.\n'
        '// Nutrition per 100 g from USDA FoodData Central (public domain, CC0):\n'
        '// U.S. Department of Agriculture, Agricultural Research Service, FoodData Central, fdc.nal.usda.gov.\n'
        '// Aliases and Indian portion sizes (katori, roti, plate...) are Vyana\'s own approximations.\n\n'
        "import type { FoodEntry } from '../services/nutrition/types';\n\n"
    )
    body = 'export const FOOD_TABLE: FoodEntry[] = ' + json.dumps(entries, indent=2, ensure_ascii=False) + ';\n'
    with open(out_path, 'w') as f:
        f.write(header + body)
    print(f'wrote {len(entries)} foods to {out_path}')


main()
