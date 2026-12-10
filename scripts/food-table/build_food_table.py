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

Each RECIPE is an Indian dish USDA doesn't have, written for Vyana as a typical home recipe:
raw ingredients in grams (USDA foods listed in INGREDIENTS) and the cooked weight. Nutrition
per 100 g = the ingredients' nutrition / cooked weight. Fried foods include the oil they soak up,
sweets the syrup. Values are typical, not exact: recipes and how thick a dish is vary.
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
    ('paneer', 170845, 'Paneer', ['paneer', 'cottage cheese', 'chhena'], {'piece': 25, 'katori': 120, 'serving': 100}),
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
    ('biryani_veg', 2708985, 'Veg biryani', ['veg biryani', 'vegetable biryani', 'veg dum biryani'], {'plate': 300, 'katori': 200}),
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
    ('barfi', 2705700, 'Barfi', ['barfi', 'burfi', 'milk barfi', 'khoya barfi', 'mawa barfi'], {'piece': 30}),
    ('sambar', 2707430, 'Sambar', ['sambar', 'sambhar', 'sambaar', 'kuzhambu'], {'katori': 150}),
    ('chana_saag', 2709632, 'Chana saag', ['chana saag', 'channa saag', 'chole saag', 'chickpea spinach curry'], {'katori': 150}),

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

# Where a food's numbers come from a different USDA food than its name suggests.
SOURCE_NOTES = {
    'paneer': "USDA whole-milk mozzarella, used for paneer (USDA's own paneer entry lists 22.5 g carbs per 100 g, far above real paneer's 1-4 g)",
}

INGREDIENTS = {
    # grains, pulses, flours
    'rice': 168877,           # white rice, raw
    'poha': 168877,           # flattened rice: USDA has none; white rice has nearly the same make-up
    'toor_dal': 172436, 'moong_dal': 174256, 'urad_dal': 174259, 'masoor_dal': 174284,
    'chana_dal': 173756,      # bengal gram (chickpeas), raw
    'rajma': 173744, 'besan': 174288, 'atta': 168893, 'maida': 168894, 'suji': 169715,
    'sabudana': 169717, 'puffed_rice': 173912, 'bread': 174924,
    # fats
    'oil': 171411, 'ghee': 171314, 'butter': 173410,
    # vegetables, fruit, flavourings
    'onion': 170000, 'tomato': 170457, 'potato': 170026, 'cauliflower': 169986, 'peas': 170419,
    'spinach': 168462, 'okra': 169260, 'brinjal': 169228, 'cabbage': 169975, 'carrot': 170393,
    'capsicum': 170427, 'green_beans': 169961, 'cucumber': 169225, 'ginger': 169231, 'garlic': 169230,
    'green_chili': 170497, 'coriander': 169997, 'lemon_juice': 167747, 'tamarind': 167763,
    'coconut': 170169, 'mango': 169910,
    # dairy
    'milk': 171265, 'curd': 171284, 'cream': 170859,
    'paneer': 170845,         # USDA's paneer lists 22 g carbs per 100 g; whole-milk mozzarella matches paneer closely
    'khoya': 170876,          # dried whole milk, as for khoya / mawa
    # sweet
    'sugar': 169655, 'jaggery': 168833,
    # meat, egg, fish
    'chicken_thigh': 173627, 'chicken_breast': 171509, 'mutton': 175303, 'egg': 171287,
    'fish': 171952, 'prawns': 175179,
    # nuts, drinks
    'peanuts': 172430, 'cashews': 170162, 'almonds': 170567, 'tea': 173227, 'coffee': 171890,
}

RECIPES = [
    # ── Breakfast and snacks ──
    ('poha', 'Poha', ['poha', 'pohe', 'kanda poha', 'aloo poha', 'batata poha', 'aval upma', 'flattened rice'],
     [('poha', 100), ('oil', 10), ('onion', 50), ('potato', 50), ('peas', 20), ('peanuts', 12), ('green_chili', 3), ('lemon_juice', 8), ('coriander', 3), ('sugar', 3)],
     330, {'plate': 200, 'katori': 150}),
    ('aloo_paratha', 'Aloo paratha', ['aloo paratha', 'aloo parantha', 'potato paratha', 'stuffed paratha'],
     [('atta', 60), ('potato', 70), ('ghee', 8), ('green_chili', 2), ('coriander', 2), ('onion', 10)],
     140, {'piece': 140}),
    ('besan_chilla', 'Besan chilla', ['besan chilla', 'besan cheela', 'chilla', 'cheela', 'besan pancake', 'pudla'],
     [('besan', 50), ('onion', 20), ('tomato', 20), ('green_chili', 2), ('coriander', 2), ('oil', 6)],
     140, {'piece': 70}),
    ('moong_chilla', 'Moong dal chilla', ['moong dal chilla', 'moong chilla', 'moong cheela', 'pesarattu'],
     [('moong_dal', 60), ('onion', 15), ('ginger', 2), ('green_chili', 2), ('oil', 6)],
     160, {'piece': 80}),
    ('dhokla', 'Dhokla', ['dhokla', 'khaman', 'khaman dhokla'],
     [('besan', 100), ('curd', 50), ('sugar', 8), ('lemon_juice', 10), ('oil', 10)],
     300, {'piece': 30, 'plate': 150}),
    ('uttapam', 'Uttapam', ['uttapam', 'uthappam', 'onion uttapam'],
     [('rice', 70), ('urad_dal', 25), ('onion', 25), ('tomato', 20), ('green_chili', 2), ('oil', 8)],
     260, {'piece': 130}),
    ('sabudana_khichdi', 'Sabudana khichdi', ['sabudana khichdi', 'sabudana', 'sago khichdi', 'tapioca khichdi'],
     [('sabudana', 100), ('peanuts', 30), ('potato', 60), ('ghee', 12), ('green_chili', 3), ('lemon_juice', 5), ('sugar', 3)],
     310, {'katori': 150, 'plate': 200}),
    ('vada_pav', 'Vada pav', ['vada pav', 'wada pav', 'vada pao', 'batata vada pav'],
     [('bread', 50), ('potato', 80), ('besan', 18), ('oil', 12), ('green_chili', 2), ('garlic', 2)],
     160, {'piece': 160}),
    ('pav_bhaji', 'Pav bhaji (with 2 pav)', ['pav bhaji', 'pao bhaji'],
     [('potato', 75), ('cauliflower', 25), ('peas', 18), ('tomato', 70), ('onion', 30), ('capsicum', 18), ('butter', 15), ('oil', 3), ('bread', 90)],
     320, {'plate': 320}),
    ('aloo_tikki', 'Aloo tikki', ['aloo tikki', 'potato tikki', 'tikki', 'aloo patties'],
     [('potato', 100), ('peas', 10), ('poha', 8), ('green_chili', 2), ('oil', 10)],
     120, {'piece': 60}),
    ('bhel_puri', 'Bhel puri', ['bhel puri', 'bhel', 'jhal muri', 'jhalmuri', 'churmuri'],
     [('puffed_rice', 30), ('besan', 8), ('oil', 7), ('onion', 20), ('tomato', 20), ('potato', 20), ('peanuts', 10), ('tamarind', 5), ('sugar', 5), ('coriander', 2)],
     125, {'plate': 125}),
    ('thepla', 'Thepla', ['thepla', 'methi thepla'],
     [('atta', 45), ('besan', 5), ('spinach', 10), ('curd', 10), ('oil', 6)],
     80, {'piece': 40}),

    # ── Rice ──
    ('khichdi', 'Khichdi', ['khichdi', 'khichri', 'khichuri', 'dal khichdi', 'moong dal khichdi', 'pongal', 'ven pongal'],
     [('rice', 60), ('moong_dal', 40), ('ghee', 10), ('ginger', 2)],
     400, {'katori': 150, 'bowl': 200, 'plate': 300}),
    ('jeera_rice', 'Jeera rice', ['jeera rice', 'cumin rice'],
     [('rice', 100), ('ghee', 10)],
     310, {'katori': 150, 'plate': 250}),
    ('veg_pulao', 'Veg pulao', ['pulao', 'pulav', 'veg pulao', 'vegetable pulao', 'matar pulao', 'peas pulao'],
     [('rice', 100), ('peas', 30), ('carrot', 30), ('green_beans', 20), ('onion', 30), ('ghee', 12)],
     420, {'katori': 150, 'plate': 250}),
    ('lemon_rice', 'Lemon rice', ['lemon rice', 'chitranna', 'nimmakaya pulihora'],
     [('rice', 100), ('oil', 12), ('peanuts', 15), ('lemon_juice', 15), ('chana_dal', 5)],
     340, {'katori': 150, 'plate': 250}),
    ('curd_rice', 'Curd rice', ['curd rice', 'dahi chawal', 'thayir sadam', 'daddojanam', 'mosaru anna'],
     [('rice', 60), ('curd', 150), ('milk', 30), ('oil', 3), ('cucumber', 20)],
     380, {'katori': 150, 'plate': 250}),

    # ── Dals and curries ──
    ('dal_makhani', 'Dal makhani', ['dal makhani', 'dal makhni', 'maa ki dal', 'kali dal'],
     [('urad_dal', 70), ('rajma', 15), ('butter', 25), ('cream', 30), ('tomato', 100), ('onion', 40), ('ginger', 5), ('garlic', 5)],
     550, {'katori': 150}),
    ('chole', 'Chole (chana masala)', ['chole', 'chana masala', 'chhole', 'chole masala', 'pindi chole', 'chickpea curry'],
     [('chana_dal', 100), ('onion', 60), ('tomato', 100), ('oil', 15), ('ginger', 5), ('garlic', 5), ('green_chili', 3)],
     500, {'katori': 150}),
    ('rajma_curry', 'Rajma (kidney bean curry)', ['rajma', 'rajma masala', 'rajma curry', 'kidney bean curry'],
     [('rajma', 100), ('onion', 60), ('tomato', 120), ('oil', 15), ('ginger', 5), ('garlic', 5)],
     520, {'katori': 150}),
    ('rasam', 'Rasam', ['rasam', 'saaru', 'tomato rasam', 'pepper rasam'],
     [('tomato', 150), ('toor_dal', 15), ('tamarind', 10), ('ghee', 5), ('garlic', 5)],
     550, {'katori': 150, 'glass': 200}),
    ('kadhi', 'Kadhi', ['kadhi', 'kadi', 'punjabi kadhi', 'gujarati kadhi', 'dahi kadhi'],
     [('curd', 200), ('besan', 25), ('oil', 10), ('ginger', 3), ('green_chili', 2)],
     450, {'katori': 150}),

    # ── Vegetables and paneer ──
    ('aloo_gobi', 'Aloo gobi', ['aloo gobi', 'aloo gobhi', 'gobi aloo', 'cauliflower potato sabzi'],
     [('potato', 200), ('cauliflower', 250), ('onion', 50), ('tomato', 60), ('oil', 25)],
     480, {'katori': 150}),
    ('aloo_sabzi', 'Aloo sabzi (potato curry)', ['aloo sabzi', 'aloo ki sabzi', 'aloo curry', 'potato curry', 'aloo rassa', 'batata bhaji'],
     [('potato', 300), ('tomato', 100), ('onion', 30), ('oil', 20)],
     520, {'katori': 150}),
    ('bhindi_masala', 'Bhindi masala', ['bhindi masala', 'bhindi sabzi', 'bhindi fry', 'okra fry', 'bhendi'],
     [('okra', 250), ('onion', 80), ('tomato', 50), ('oil', 25)],
     300, {'katori': 120}),
    ('baingan_bharta', 'Baingan bharta', ['baingan bharta', 'bharta', 'baingan ka bharta', 'begun pora', 'vangyache bharit'],
     [('brinjal', 400), ('onion', 60), ('tomato', 80), ('oil', 20), ('garlic', 5)],
     380, {'katori': 150}),
    ('matar_paneer', 'Matar paneer', ['matar paneer', 'mutter paneer', 'peas paneer'],
     [('paneer', 150), ('peas', 120), ('onion', 60), ('tomato', 120), ('oil', 20), ('cream', 10)],
     560, {'katori': 150}),
    ('paneer_butter_masala', 'Paneer butter masala', ['paneer butter masala', 'paneer makhani', 'butter paneer', 'shahi paneer', 'kadai paneer', 'paneer masala'],
     [('paneer', 200), ('tomato', 250), ('onion', 50), ('butter', 30), ('cream', 50), ('cashews', 15), ('sugar', 5)],
     560, {'katori': 150}),
    ('cabbage_sabzi', 'Cabbage sabzi', ['cabbage sabzi', 'patta gobhi', 'bandh gobhi', 'cabbage poriyal', 'cabbage thoran'],
     [('cabbage', 400), ('peas', 30), ('coconut', 20), ('oil', 15)],
     370, {'katori': 120}),
    ('beans_poriyal', 'Beans poriyal', ['beans poriyal', 'beans sabzi', 'beans thoran', 'beans upkari', 'green beans sabzi'],
     [('green_beans', 300), ('coconut', 25), ('oil', 12)],
     300, {'katori': 120}),

    # ── Chicken, mutton, egg and fish ──
    ('butter_chicken', 'Butter chicken', ['butter chicken', 'murgh makhani', 'chicken makhani', 'chicken tikka masala', 'tikka masala'],
     [('chicken_thigh', 500), ('butter', 40), ('cream', 80), ('tomato', 300), ('curd', 60), ('cashews', 20), ('onion', 30), ('sugar', 8), ('ginger', 8), ('garlic', 8)],
     900, {'katori': 150}),
    ('chicken_tikka', 'Chicken tikka', ['chicken tikka', 'chicken kebab', 'murgh tikka', 'chicken seekh kebab'],
     [('chicken_breast', 500), ('curd', 100), ('oil', 15), ('lemon_juice', 10), ('ginger', 5), ('garlic', 5)],
     400, {'piece': 30, 'plate': 200}),
    ('tandoori_chicken', 'Tandoori chicken (meat only)', ['tandoori chicken', 'tandoori murgh', 'chicken tandoori'],
     [('chicken_thigh', 500), ('curd', 100), ('oil', 15), ('lemon_juice', 10), ('ginger', 5), ('garlic', 5)],
     400, {'piece': 120, 'plate': 250}),
    ('egg_curry', 'Egg curry', ['egg curry', 'anda curry', 'egg masala', 'dimer jhol', 'mutta curry'],
     [('egg', 300), ('onion', 100), ('tomato', 150), ('oil', 30), ('ginger', 5), ('garlic', 5)],
     620, {'katori': 150}),
    ('mutton_curry', 'Mutton curry', ['mutton curry', 'goat curry', 'mutton masala', 'kosha mangsho', 'mutton rogan josh', 'rogan josh', 'lamb curry'],
     [('mutton', 500), ('onion', 150), ('tomato', 150), ('curd', 50), ('oil', 40), ('ginger', 10), ('garlic', 10)],
     800, {'katori': 150}),
    ('keema', 'Keema (mince curry)', ['keema', 'kheema', 'keema matar', 'mutton keema', 'chicken keema', 'mince curry'],
     [('mutton', 500), ('peas', 100), ('onion', 120), ('tomato', 120), ('oil', 35), ('ginger', 8), ('garlic', 8)],
     720, {'katori': 150}),
    ('fish_fry', 'Fish fry', ['fish fry', 'machli fry', 'mach bhaja', 'meen varuval', 'fried fish'],
     [('fish', 300), ('rice', 15), ('oil', 25), ('lemon_juice', 5), ('ginger', 3), ('garlic', 3)],
     280, {'piece': 80}),
    ('prawn_curry', 'Prawn curry', ['prawn curry', 'prawns curry', 'shrimp curry', 'chingri malai curry', 'jhinga curry'],
     [('prawns', 300), ('coconut', 60), ('onion', 80), ('tomato', 100), ('oil', 20)],
     560, {'katori': 150}),

    # ── Sides ──
    ('raita', 'Raita', ['raita', 'cucumber raita', 'boondi raita', 'onion raita', 'pachadi'],
     [('curd', 200), ('cucumber', 80), ('onion', 20)],
     300, {'katori': 120}),
    ('coconut_chutney', 'Coconut chutney', ['coconut chutney', 'nariyal chutney', 'thengai chutney'],
     [('coconut', 100), ('chana_dal', 15), ('green_chili', 5), ('oil', 3), ('ginger', 2)],
     180, {'tbsp': 15, 'serving': 30}),

    # ── Sweets ──
    ('kheer', 'Kheer (rice pudding)', ['kheer', 'payasam', 'payesh', 'rice kheer', 'chawal ki kheer', 'phirni'],
     [('milk', 1000), ('rice', 50), ('sugar', 70), ('almonds', 10), ('cashews', 10)],
     750, {'katori': 120}),
    ('gulab_jamun', 'Gulab jamun (in syrup)', ['gulab jamun', 'gulab jamoon', 'kala jamun', 'pantua'],
     [('khoya', 100), ('maida', 20), ('ghee', 25), ('sugar', 140)],
     420, {'piece': 40}),
    ('jalebi', 'Jalebi', ['jalebi', 'jilebi', 'jilapi', 'imarti'],
     [('maida', 100), ('curd', 15), ('oil', 40), ('sugar', 110)],
     300, {'piece': 25}),
    ('rasgulla', 'Rasgulla (in syrup)', ['rasgulla', 'rosogolla', 'rasagola', 'rasgolla'],
     [('paneer', 100), ('sugar', 50)],
     260, {'piece': 50}),
    ('suji_halwa', 'Suji halwa (sheera)', ['suji halwa', 'sooji halwa', 'rava kesari', 'kesari', 'sheera', 'sheera halwa', 'halwa'],
     [('suji', 100), ('ghee', 60), ('sugar', 90), ('cashews', 10)],
     420, {'katori': 100}),
    ('gajar_halwa', 'Gajar halwa', ['gajar halwa', 'gajar ka halwa', 'carrot halwa'],
     [('carrot', 500), ('milk', 500), ('sugar', 100), ('ghee', 40), ('cashews', 10), ('almonds', 10)],
     620, {'katori': 100}),

    # ── Drinks ──
    ('masala_chai', 'Masala chai (with milk and sugar)', ['chai', 'masala chai', 'tea with milk', 'milk tea', 'cutting chai', 'adrak chai', 'doodh chai'],
     [('milk', 60), ('tea', 100), ('sugar', 8)],
     160, {'cup': 120, 'glass': 200}, 1.03),
    ('filter_coffee', 'Filter coffee (with milk and sugar)', ['filter coffee', 'kaapi', 'south indian coffee', 'coffee with milk', 'milk coffee'],
     [('milk', 100), ('coffee', 40), ('sugar', 8)],
     145, {'cup': 120, 'glass': 150}, 1.03),
    ('sweet_lassi', 'Sweet lassi', ['lassi', 'sweet lassi', 'meethi lassi'],
     [('curd', 200), ('sugar', 25)],
     270, {'glass': 250}, 1.04),
    ('mango_lassi', 'Mango lassi', ['mango lassi', 'aam lassi'],
     [('curd', 150), ('mango', 100), ('sugar', 15), ('milk', 30)],
     295, {'glass': 250}, 1.04),
    ('badam_milk', 'Badam milk', ['badam milk', 'badam doodh', 'kesar badam milk'],
     [('milk', 250), ('almonds', 10), ('sugar', 15)],
     265, {'glass': 250}, 1.04),
    ('nimbu_pani', 'Nimbu pani (lemonade)', ['nimbu pani', 'shikanji', 'lemonade', 'nimbu sharbat'],
     [('lemon_juice', 20), ('sugar', 15)],
     265, {'glass': 250}, 1.02),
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
    wanted = {food[1] for food in FOODS} | set(INGREDIENTS.values())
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
    missing = [f for f in FOODS if f[1] not in found] + [(k, i) for k, i in INGREDIENTS.items() if i not in found]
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
            'source': f"{data['source']}; {SOURCE_NOTES[key]}" if key in SOURCE_NOTES else data['source'],
            'per100g': {k: per100.get(k, 0) for k in ('kcal', 'protein', 'carbs', 'fat', 'fibre')},
            'aliases': aliases,
            'portions': {u: round(g, 1) for u, g in sorted(portions.items())},
        }
        if ml_to_g:
            entry['mlToG'] = ml_to_g
        entries.append(entry)

    for key, name, aliases, parts, cooked, portions, *rest in RECIPES:
        totals = dict.fromkeys(('kcal', 'protein', 'carbs', 'fat', 'fibre'), 0.0)
        for ingredient, grams in parts:
            per100 = found[INGREDIENTS[ingredient]]['per100']
            for nutrient in totals:
                totals[nutrient] += per100.get(nutrient, 0) * grams / 100
        listed = ', '.join(f"{ingredient.replace('_', ' ')} {grams} g" for ingredient, grams in parts)
        entry = {
            'key': key,
            'name': name,
            'usda': f'Vyana recipe: {listed}; {cooked} g cooked',
            'source': 'Vyana recipe; ingredient values from USDA FoodData Central (SR Legacy)',
            'per100g': {k: round(v / cooked * 100, 1) for k, v in totals.items()},
            'aliases': aliases,
            'portions': dict(sorted(portions.items())),
        }
        if rest:
            entry['mlToG'] = rest[0]
        entries.append(entry)

    # A name must point to one food, or the chat can't tell which one is meant.
    seen = {}
    for entry in entries:
        for alias in entry['aliases']:
            other = seen.setdefault(alias.lower(), entry['key'])
            if other != entry['key']:
                sys.exit(f'"{alias}" is used by both {other} and {entry["key"]}')

    header = (
        '// Generated by scripts/food-table/build_food_table.py. Do not edit by hand.\n'
        '// Nutrition per 100 g from USDA FoodData Central (public domain, CC0):\n'
        '// U.S. Department of Agriculture, Agricultural Research Service, FoodData Central, fdc.nal.usda.gov.\n'
        '// Aliases and Indian portion sizes (katori, roti, plate...) are Vyana\'s own approximations.\n'
        '// Dishes USDA doesn\'t have are Vyana recipes computed from USDA ingredients (see the build script).\n\n'
        "import type { FoodEntry } from '../services/nutrition/types';\n\n"
    )
    body = 'export const FOOD_TABLE: FoodEntry[] = ' + json.dumps(entries, indent=2, ensure_ascii=False) + ';\n'
    with open(out_path, 'w') as f:
        f.write(header + body)
    print(f'wrote {len(entries)} foods to {out_path}')


main()
