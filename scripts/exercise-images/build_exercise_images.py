"""
Builds the exercise drawings shown in the Gym screens:
  assets/exercises/<slug>-relaxed.png and <slug>-contracted.png   (light lines on transparent, for the dark theme)
  assets/exercises/CREDITS.md                            (attribution required by CC BY-SA 4.0)
  src/data/exerciseImages.ts                             (app exercise name -> drawings)

The drawings are from Everkinetic (https://github.com/everkinetic/data), released by
Greg Priday under CC BY-SA 4.0. A few Everkinetic drawings missing from that repo are taken
from wger (https://wger.de), which hosts them under CC BY-SA 3.0. The recoloured copies made
here are under the same licenses.

Usage (needs ffmpeg and curl on PATH; the wger drawings are downloaded):
  git clone --depth 1 https://github.com/everkinetic/data.git <dir>
  python3 -I scripts/exercise-images/build_exercise_images.py <dir>/dist .

Each DRAWINGS entry gives: the Everkinetic id, a file name, and the app's exercise names it
shows (from src/utils/exerciseCatalog.ts and src/data/workoutPlans.ts). Only map a name when
the drawing shows that movement with that equipment. Exercises without a matching drawing get
one of Vyana's own figure drawings instead (src/data/exerciseFigures.ts), which is better than a
misleading picture.
"""
import json
import os
import re
import subprocess
import sys
import tempfile

dist_dir, repo_dir = sys.argv[1], sys.argv[2]

# (Everkinetic id, file slug, app exercise names)
DRAWINGS = [
    # ── Chest ──
    ('0042', 'bench-press-barbell', ['Barbell Bench Press']),
    ('0043', 'bench-press-barbell-incline', ['Incline Barbell Bench Press']),
    ('0051', 'bench-press-barbell-decline', ['Barbell Declined Bench Press']),
    ('0055', 'bench-press-dumbbell', ['Dumbbell Bench Press']),
    ('0061', 'bench-press-dumbbell-incline', ['Incline Dumbbell Bench Press', 'Incline Dumbbell Press']),
    ('0052', 'bench-press-dumbbell-decline', ['Dumbbell Declined Bench Press']),
    ('0066', 'chest-press-machine', ['Chest Press Machine']),
    ('0048', 'cable-crossover', ['Cable Crossover']),
    ('0056', 'dumbbell-fly', ['Dumbbell Fly']),
    ('0062', 'dumbbell-fly-incline', ['Incline Dumbbell Fly']),
    ('0077', 'push-up', ['Push Ups', 'Push-Up']),

    # ── Shoulders ──
    ('0004', 'seated-military-press', ['Seated Barbell Shoulder Press', 'Overhead Press']),
    ('0018', 'dumbbell-lateral-raise', ['Dumbbell Lateral Raise', 'Lateral Raise']),
    ('0033', 'dumbbell-front-raise', ['Dumbbell Front Raise', 'Alternate Dumbbell Front Raise Neutral Grip']),
    ('0008', 'cable-front-raise', ['Single-Arm Cable Front Raise', 'One-Arm Low-Pulley Front Raise Neutral Grip']),
    ('0014', 'barbell-upright-row', ['Barbell Upright Row']),
    ('0032', 'bent-over-rear-delt-raise', ['Bent-Over Lateral Raise']),

    # ── Legs ──
    ('0122', 'barbell-squat', ['Squat', 'Back Squat']),
    ('0138', 'front-squat', ['Front Squat']),
    ('0123', 'hack-squat-machine', ['Hack Squat']),
    ('0127', 'leg-press', ['Leg Press']),
    ('0142', 'leg-extension', ['Leg Extension', 'Single Leg Extension']),
    ('0117', 'lying-leg-curl', ['Lying Leg Curl', 'Leg Curl']),
    ('0119', 'seated-leg-curl', ['Seated Leg Curl']),
    ('0115', 'dumbbell-lunge', ['Lunge']),
    ('0132', 'bulgarian-split-squat', ['Barbell Bulgarian Split Squat', 'Bodyweight Bulgarian Split Squat', 'Bulgarian Split Squat']),
    ('0121', 'walking-lunge', ['Walking Lunge']),
    ('0118', 'romanian-deadlift', ['Romanian Deadlift', 'Barbell Stiff-Leg Deadlift']),
    ('0101', 'good-morning', ['Good Morning']),
    ('0109', 'glute-bridge', ['Bodyweight Glute Bridge', 'Banded Glute Bridge', 'Glute Bridge']),
    ('0137', 'dumbbell-step-up', ['Dumbbell Step Up']),
    ('0156', 'hip-abductor-machine', ['Seated Hip Abduction Machine']),
    ('0112', 'cable-kickback', ['Standing Cable Kickback']),
    ('0282', 'standing-calf-raise-machine', ['Standing Calf Raise']),

    # ── Back ──
    ('0099', 'barbell-deadlift', ['Barbell Deadlift', 'Deadlift']),
    ('0107', 'dumbbell-deadlift', ['Dumbbell Deadlift', 'Dumbbell Stiff-Leg Deadlift']),
    ('0028', 'barbell-row', ['Barbell Row']),
    ('0026', 'barbell-row-reverse-grip', ['Barbell Bent Over Rows Supinated Grip']),
    ('0029', 't-bar-row', ['T-Bar Rows']),
    ('0024', 'one-arm-dumbbell-row', ['Dumbbell Bent-Over Row (Single Arm)', 'Dumbbell Row']),
    ('0025', 'seated-cable-row', ['Seated Cable Row']),
    # Everkinetic titles 0095 "Underhand", but it is drawn with a wide overhand grip.
    ('0095', 'wide-grip-pulldown', ['Wide-Grip Pulldown']),
    ('0096', 'v-bar-pulldown', ['Close-Grip Pulldown']),
    ('0093', 'underhand-pulldown', ['Reverse-Grip Pulldown']),
    ('0092', 'straight-arm-pushdown', ['Straight Arm Lat Pulldown']),
    ('0087', 'pull-up', ['Pull Up', 'Pull-Up', 'Pull-Up (or Lat Pulldown)']),
    ('0079', 'dumbbell-pullover', ['Dumbbell Pullover']),
    ('0045', 'bent-arm-pullover', ['Barbell Pullover']),
    ('0030', 'barbell-shrug', ['Barbell Shrug']),
    ('0005', 'dumbbell-shrug', ['Dumbbell Shrugs']),

    # ── Abs ──
    ('0291', 'crunch', ['Crunch']),
    ('0289', 'cross-body-crunch', ['Oblique Crunch']),
    ('0287', 'bent-knee-hip-raise', ['Bent Knee Reverse Crunch']),
    ('0288', 'rope-cable-crunch', ['Rope Ab Pulldown']),

    # ── Biceps ──
    ('0211', 'barbell-curl', ['Barbell Curl']),
    ('0226', 'ez-bar-curl', ['EZ Barbell Curl']),
    ('0239', 'barbell-preacher-curl', ['EZ Barbell Preacher Curl']),
    ('0224', 'dumbbell-curl', ['Dumbbell Curl']),
    ('0223', 'alternating-dumbbell-curl', ['Alternating Dumbbell Curl']),
    ('0227', 'hammer-curl', ['Hammer Curl']),
    ('0214', 'incline-dumbbell-curl', ['Incline Dumbbell Curl']),
    ('0220', 'concentration-curl', ['Dumbbell Concentration Curl']),
    ('0216', 'rope-hammer-curl', ['Rope Cable Curl']),
    ('0212', 'cable-curl', ['Straight Bar Low Pulley Cable Curl']),
    ('0247', 'one-arm-cable-curl', ['Single-Arm Low Pulley Cable Curl']),

    # ── Triceps ──
    ('0205', 'triceps-pushdown', ['Triceps Pressdown', 'Triceps Pushdown']),
    ('0206', 'triceps-rope-pushdown', ['Cable Rope Pushdown']),
    ('0189', 'reverse-grip-pushdown', ['Reverse Grip Cable Triceps Extension with Barbell']),
    ('0166', 'one-arm-cable-extension', ['Single-Arm Cable Triceps Extension', 'Single-Arm Cable Triceps Extension with Supinated Grip']),
    ('0183', 'lying-triceps-press', ['Lying Triceps Extension']),
    ('0181', 'lying-dumbbell-extension', ['Lying Dumbbell Triceps Extension']),
    ('0198', 'dumbbell-overhead-extension', ['Dumbbell Overhead Triceps Extension']),
    ('0199', 'one-arm-cable-overhead-extension', ['Overhead Triceps Extension']),
    ('0193', 'seated-barbell-overhead-extension', ['Seated Barbell French Press']),
    ('0049', 'close-grip-bench-press', ['Close Grip Bench Press']),
    ('0204', 'dumbbell-kickback', ['Kickback']),
    ('0162', 'bench-dips', ['Bench Dips']),
    ('0172', 'triceps-dips', ['Parallel Dip Bar']),
]

# Everkinetic drawings that the Everkinetic repo lacks, as hosted by wger under CC BY-SA 3.0:
# (wger exercise id, file slug, title, relaxed image URL, contracted image URL, app exercise names)
WGER = 'https://wger.de/media/exercise-images'
WGER_DRAWINGS = [
    (135, 'butterfly-machine', 'Butterfly', f'{WGER}/98/Butterfly-machine-2.png', f'{WGER}/98/Butterfly-machine-1.png',
     ['Pec Deck']),
    (567, 'dumbbell-shoulder-press', 'Shoulder Press, Dumbbells', f'{WGER}/123/dumbbell-shoulder-press-large-1.png',
     f'{WGER}/123/dumbbell-shoulder-press-large-2.png', ['Dumbbell Shoulder Press']),
    (152, 'chin-up', 'Chin Up', f'{WGER}/152/6c1a7459-266d-491a-bd50-7cbaea2bc771.png',
     f'{WGER}/152/b2c5a9f9-8beb-41f7-841c-9664d22a427e.png', ['Pull Up with a Supinated Grip']),
]

# Longest side in pixels. Shown at most ~140 dp tall, so this is sharp up to ~3x screens.
SIZE = 400
# Line colour (grey level) on a transparent background, and alpha levels kept (fewer = smaller PNG).
LINE_GREY = 236
ALPHA_STEP = 16

out_dir = os.path.join(repo_dir, 'assets', 'exercises')
ts_path = os.path.join(repo_dir, 'src', 'data', 'exerciseImages.ts')
catalog = {e['id']: e for e in json.load(open(os.path.join(dist_dir, 'exercises.json'), encoding='utf-8'))}


def check_spec():
    ids, slugs, names = set(), set(), set()
    for ek_id, slug, app_names in DRAWINGS:
        assert ek_id in catalog, f'unknown Everkinetic id {ek_id}'
        assert ek_id not in ids, f'id {ek_id} listed twice'
        assert slug not in slugs and re.fullmatch(r'[a-z0-9-]+', slug), f'bad or repeated slug {slug}'
        for name in app_names:
            assert name not in names, f'{name} mapped twice'
            names.add(name)
        ids.add(ek_id)
        slugs.add(slug)
    for _, slug, _, _, _, app_names in WGER_DRAWINGS:
        assert slug not in slugs and re.fullmatch(r'[a-z0-9-]+', slug), f'bad or repeated slug {slug}'
        for name in app_names:
            assert name not in names, f'{name} mapped twice'
            names.add(name)
        slugs.add(slug)


def pose_files(ek_id):
    """(relaxed, contracted) PNG paths. Everkinetic names poses by the muscle, not by order:
    the relaxed pose is the stretched one (the bottom of a squat), so it isn't always the start."""
    pngs = catalog[ek_id]['png']
    relaxed = next(p for p in pngs if p.endswith('-relaxation.png'))
    contracted = next(p for p in pngs if p.endswith('-tension.png'))
    return os.path.join(dist_dir, relaxed), os.path.join(dist_dir, contracted)


def convert(src, dest):
    """Black lines on white (or on transparent) -> light lines on transparent, scaled to SIZE."""
    scale = f"scale=w='if(gt(iw,ih),{SIZE},-2)':h='if(gt(iw,ih),-2,{SIZE})':flags=lanczos"
    graph = (
        '[0:v]format=rgba,split[img][base];[base]drawbox=x=0:y=0:w=iw:h=ih:color=white:t=fill[white];'
        f'[white][img]overlay=format=auto,format=gray,{scale},negate,'
        f"lut=c0='trunc(val/{ALPHA_STEP})*{255 // (256 // ALPHA_STEP - 1)}',split[shape][alpha];"
        f'[shape]geq=lum={LINE_GREY}[ink];[ink][alpha]alphamerge,format=ya8[out]'
    )
    subprocess.run(
        ['ffmpeg', '-y', '-loglevel', 'error', '-i', src, '-filter_complex', graph, '-map', '[out]', dest],
        check=True,
    )


def camel(slug):
    head, *rest = slug.split('-')
    name = head + ''.join(part.capitalize() for part in rest)
    return f'_{name}' if name[0].isdigit() else name


def main():
    check_spec()
    os.makedirs(out_dir, exist_ok=True)
    wanted = set()
    for ek_id, slug, _ in DRAWINGS:
        relaxed, contracted = pose_files(ek_id)
        for src, pose in ((relaxed, 'relaxed'), (contracted, 'contracted')):
            name = f'{slug}-{pose}.png'
            convert(src, os.path.join(out_dir, name))
            wanted.add(name)
    with tempfile.TemporaryDirectory() as tmp:
        for _, slug, _, relaxed_url, contracted_url, _ in WGER_DRAWINGS:
            for url, pose in ((relaxed_url, 'relaxed'), (contracted_url, 'contracted')):
                src = os.path.join(tmp, f'{slug}-{pose}.png')
                subprocess.run(['curl', '-sfL', '--max-time', '60', '-o', src, url], check=True)
                name = f'{slug}-{pose}.png'
                convert(src, os.path.join(out_dir, name))
                wanted.add(name)
    # Remove drawings from earlier builds that are no longer mapped (only files this script makes).
    for name in os.listdir(out_dir):
        if re.search(r'-(relaxed|contracted)\.png$', name) and name not in wanted:
            os.remove(os.path.join(out_dir, name))

    lines = [
        '// Generated by scripts/exercise-images/build_exercise_images.py. Do not edit by hand.',
        '// Drawings: Everkinetic (https://github.com/everkinetic/data) by Greg Priday, CC BY-SA 4.0,',
        '// a few via wger.de under CC BY-SA 3.0; recoloured and resized for the app.',
        '// See assets/exercises/CREDITS.md.',
        "import type { ImageSourcePropType } from 'react-native';",
        '',
        '/** An exercise drawn with the target muscle relaxed (stretched) and contracted. */',
        'export type ExercisePoses = {',
        '  relaxed: ImageSourcePropType;',
        '  contracted: ImageSourcePropType;',
        '  /** Shown under the drawings, as their license asks. */',
        '  credit: string;',
        '};',
        '',
    ]
    all_drawings = [(slug, names, 'Everkinetic, CC BY-SA 4.0') for _, slug, names in DRAWINGS] + [
        (d[1], d[5], 'Everkinetic via wger.de, CC BY-SA 3.0') for d in WGER_DRAWINGS
    ]
    for slug, _, credit in all_drawings:
        lines += [
            f'const {camel(slug)}: ExercisePoses = {{',
            f"  relaxed: require('../../assets/exercises/{slug}-relaxed.png'),",
            f"  contracted: require('../../assets/exercises/{slug}-contracted.png'),",
            f'  credit: {json.dumps(credit)},',
            '};',
        ]
    lines += ['', '/** Drawings by the app\'s exercise names (catalog and workout plans). */']
    lines.append('export const EXERCISE_POSES: Record<string, ExercisePoses> = {')
    for slug, app_names, _ in all_drawings:
        for name in app_names:
            lines.append(f'  {json.dumps(name)}: {camel(slug)},')
    lines += ['};', '']
    with open(ts_path, 'w', encoding='utf-8') as f:
        f.write('\n'.join(lines))

    credits = [
        '# Exercise drawings',
        '',
        'These drawings are from **Everkinetic** (https://github.com/everkinetic/data), an open data',
        'project by Greg Priday, licensed under',
        '[Creative Commons Attribution-ShareAlike 4.0](https://creativecommons.org/licenses/by-sa/4.0/).',
        '',
        'Changes: recoloured to light lines on a transparent background and resized, by',
        '`scripts/exercise-images/build_exercise_images.py`. These adapted drawings are released',
        'under the same CC BY-SA 4.0 license.',
        '',
        '| File | Everkinetic exercise |',
        '|---|---|',
    ]
    for ek_id, slug, _ in DRAWINGS:
        credits.append(f'| `{slug}-relaxed.png`, `{slug}-contracted.png` | {ek_id} {catalog[ek_id]["title"]} |')
    credits += [
        '',
        'These Everkinetic drawings are not in that repository; they come from **wger**',
        '(https://wger.de), which hosts them under',
        '[Creative Commons Attribution-ShareAlike 3.0](https://creativecommons.org/licenses/by-sa/3.0/),',
        'author Everkinetic. Changed the same way, and released under CC BY-SA 3.0.',
        '',
        '| File | wger exercise |',
        '|---|---|',
    ]
    for wger_id, slug, title, *_ in WGER_DRAWINGS:
        credits.append(f'| `{slug}-relaxed.png`, `{slug}-contracted.png` | {wger_id} {title} |')
    with open(os.path.join(out_dir, 'CREDITS.md'), 'w', encoding='utf-8') as f:
        f.write('\n'.join(credits) + '\n')

    count = len(all_drawings)
    names = sum(len(n) for _, n, _ in all_drawings)
    print(f'{count} drawings, {names} exercise names -> {out_dir}, {ts_path}')


main()
