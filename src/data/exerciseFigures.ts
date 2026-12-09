/**
 * Figure drawings, made for Vyana, for exercises that have no open-licensed drawing. Each
 * exercise has two positions, like the drawings: relaxed (muscle stretched, often the start)
 * and contracted (the working position, shown as the thumbnail).
 * Angles: 0 = forward (right), 90 = up, -90 = down, 180 = back. See src/utils/figureGeometry.ts.
 * In front views, limb 0 is on the left of the picture.
 */
import type { FigurePose, Limb, Prop } from '../utils/figureGeometry';

export type FigurePair = { relaxed: FigurePose; contracted: FigurePose };

// ── Building blocks ──
const DOWN: Limb = [-90, -90];
const STAND: Limb = [-90, -90, 0];
const FORWARD: Limb = [0, 0];
const UP: Limb = [88, 88];
/** Hands at the shoulders, as for a press. */
const RACK: Limb = [-60, 85];
/** Hands behind the neck, as for a behind-the-neck press. */
const BEHIND_NECK: Limb = [-105, 95];
const SEATED_LEG: Limb = [0, -90, 0];
const SQUAT_LEG: Limb = [-10, -110, 0];
const KNEEL_LEG: Limb = [-90, 180, 180];
/** Front view: arms hanging, and hands on the hips. */
const FRONT_DOWN: [Limb, Limb] = [[-95, -92], [-85, -88]];
const HANDS_ON_HIPS: [Limb, Limb] = [[230, -40], [-50, 220]];
const FRONT_STAND: [Limb, Limb] = [[-95, -90], [-85, -90]];
/** Front view: hands together in front of the chest. */
const HANDS_AT_CHEST: [Limb, Limb] = [[-80, 60], [-100, 120]];
/** Straight-arm plank (top of a push-up) and forearm plank: hands and toes on the floor. */
const HIGH_PLANK = { torso: 21, arms: [DOWN, DOWN] as [Limb, Limb], legs: [[201, 201, -80], [201, 201, -80]] as [Limb, Limb] };
const LOW_PLANK = { torso: 7, arms: [[-90, 0], [-90, 0]] as [Limb, Limb], legs: [[187, 187, -80], [187, 187, -80]] as [Limb, Limb] };

const both = <T,>(x: T): [T, T] => [x, x];
const pose = (p: Partial<FigurePose> & Pick<FigurePose, 'torso'>): FigurePose => ({
  arms: both(DOWN),
  legs: both(STAND),
  ...p,
});
const standing = (p: Partial<FigurePose> = {}): FigurePose => pose({ torso: 90, ...p });
const seated = (p: Partial<FigurePose> = {}): FigurePose =>
  pose({ torso: 90, legs: both(SEATED_LEG), ...p, props: [bench(-16, -10), ...(p.props ?? [])] });
const front = (p: Partial<FigurePose> = {}): FigurePose => pose({ view: 'front', torso: 90, arms: FRONT_DOWN, legs: FRONT_STAND, ...p });
const bench = (x: number, y: number, w = 32): Prop => ({ kind: 'rect', x, y, w, h: 6, legs: true });
const plate = (r = 15, at: 'hands' | 'hip' | 'finger0' = 'hands', dy = 0): Prop => ({ kind: 'plate', at: { at, dy }, r });
const dumbbell: Prop = { kind: 'dumbbell', at: { at: 'hands' } };
const kettlebell: Prop = { kind: 'kettlebell', at: { at: 'hands' } };
const pullUpBar: Prop = { kind: 'dot', at: { at: 'hands' }, r: 4 };
const kneeBand: Prop = { kind: 'band', at: { at: 'knee0' }, to: { at: 'knee1' } };
const cableTo = (x: number, y: number, from: 'hands' | 'hand0' | 'hand1' = 'hands'): Prop => ({ kind: 'cable', from: { at: from }, to: { x, y } });

// Shared by exercises with the same picture.
const GOBLET_SQUAT: FigurePair = {
  relaxed: standing({ arms: both<Limb>([-80, 75]), props: [{ kind: 'dumbbell', at: { at: 'hands', dx: 4 } }] }),
  contracted: pose({ torso: 62, arms: both<Limb>([-85, 70]), legs: both(SQUAT_LEG), props: [{ kind: 'dumbbell', at: { at: 'hands', dx: 4 } }] }),
};
const HIP_THRUST = (extra: Prop[]): FigurePair => ({
  relaxed: pose({ torso: 160, arms: both<Limb>([-20, -20]), legs: both<Limb>([30, -90, 0]), props: [bench(-62, 5, 26), plate(16, 'hip', 19), ...extra] }),
  contracted: pose({ torso: 185, arms: both<Limb>([5, 5]), legs: both<Limb>([5, -90, 0]), props: [bench(-64, -16, 26), plate(16, 'hip', 19), ...extra] }),
});
const FROG_PUMP = (extra: Prop[]): FigurePair => ({
  relaxed: pose({ torso: 180, arms: both(FORWARD), legs: both<Limb>([30, -150, -30]), props: extra }),
  contracted: pose({ torso: 205, arms: both(FORWARD), legs: both<Limb>([0, -135, -20]), props: extra }),
});
const WRIST = (down: number, up: number): FigurePair => ({
  relaxed: seated({ torso: 50, arms: both<Limb>([-95, -3, down]), props: [plate(8, 'finger0')] }),
  contracted: seated({ torso: 50, arms: both<Limb>([-95, -3, up]), props: [plate(8, 'finger0')] }),
});
const BEHIND_NECK_PRESS = (base: (p: Partial<FigurePose>) => FigurePose): FigurePair => ({
  relaxed: base({ arms: both(BEHIND_NECK), props: [plate()] }),
  contracted: base({ arms: both<Limb>([95, 92]), props: [plate()] }),
});

export const EXERCISE_FIGURES: Record<string, FigurePair> = {
  // ── Shoulders ──
  'Standing Barbell Shoulder Press': {
    relaxed: standing({ arms: both(RACK), props: [plate()] }),
    contracted: standing({ arms: both(UP), props: [plate()] }),
  },
  'Smith Machine Shoulder Press': {
    relaxed: seated({ arms: both(RACK), props: [{ kind: 'rail', at: { at: 'hands' } }, plate()] }),
    contracted: seated({ arms: both(UP), props: [{ kind: 'rail', at: { at: 'hands' } }, plate()] }),
  },
  'Seated Behind the Neck Barbell Shoulder Press': BEHIND_NECK_PRESS(seated),
  'Standing Behind the Neck Barbell Shoulder Press': BEHIND_NECK_PRESS(standing),
  'Dumbbell Push Press': {
    relaxed: pose({ torso: 88, arms: both(RACK), legs: both<Limb>([-72, -106, 0]), props: [dumbbell] }),
    contracted: standing({ arms: both(UP), props: [dumbbell] }),
  },
  'Barbell Push Press': {
    relaxed: pose({ torso: 88, arms: both(RACK), legs: both<Limb>([-72, -106, 0]), props: [plate()] }),
    contracted: standing({ arms: both(UP), props: [plate()] }),
  },
  'Barbell Front Raise': {
    relaxed: standing({ arms: both<Limb>([-84, -84]), props: [plate()] }),
    contracted: standing({ arms: both(FORWARD), props: [plate()] }),
  },
  'Two-Handed Dumbbell Front Raise': {
    relaxed: standing({ arms: both<Limb>([-84, -84]), props: [dumbbell] }),
    contracted: standing({ arms: both(FORWARD), props: [dumbbell] }),
  },
  'High Cable Rear Delt Fly': {
    relaxed: front({ arms: [[-30, 0], [210, 180]], props: [cableTo(78, 72, 'hand0'), cableTo(-78, 72, 'hand1')] }),
    contracted: front({ arms: [[180, 180], [0, 0]], props: [cableTo(78, 72, 'hand0'), cableTo(-78, 72, 'hand1')] }),
  },
  'Cable One-Arm Lateral Raise': {
    relaxed: front({ arms: [[-70, -60], [-85, -88]], props: [cableTo(58, -78, 'hand0')] }),
    contracted: front({ arms: [[175, 178], [-85, -88]], props: [cableTo(58, -78, 'hand0')] }),
  },

  // ── Legs: squats and jumps ──
  'Bodyweight Squat': {
    relaxed: standing({ arms: both(FORWARD) }),
    contracted: pose({ torso: 55, arms: both<Limb>([5, 5]), legs: both<Limb>([-8, -112, 0]) }),
  },
  '1.5 Rep Bodyweight Squats': {
    relaxed: pose({ torso: 55, arms: both<Limb>([5, 5]), legs: both<Limb>([-8, -112, 0]) }),
    contracted: pose({ torso: 70, arms: both(FORWARD), legs: both<Limb>([-45, -112, 0]) }),
  },
  'Dumbbell Goblet Squat': GOBLET_SQUAT,
  'Goblet Squat': GOBLET_SQUAT,
  'Medicine Ball Squat': {
    relaxed: standing({ arms: both<Limb>([-80, 75]), props: [{ kind: 'ball', at: { at: 'hands', dx: 7 } }] }),
    contracted: pose({ torso: 62, arms: both<Limb>([-85, 70]), legs: both(SQUAT_LEG), props: [{ kind: 'ball', at: { at: 'hands', dx: 7 } }] }),
  },
  'Mini-Band Air Squat': {
    relaxed: front({ arms: HANDS_AT_CHEST, legs: [[-97, -90], [-83, -90]], props: [kneeBand] }),
    contracted: front({ arms: HANDS_AT_CHEST, legs: [[220, -80], [-40, -100]], props: [kneeBand] }),
  },
  'Jump Squat': {
    relaxed: pose({ torso: 55, arms: both<Limb>([-125, -120]), legs: both<Limb>([-8, -112, 0]) }),
    contracted: standing({ arms: both<Limb>([80, 85]), legs: both<Limb>([-90, -90, -60]), lift: 18 }),
  },
  'Knee Tuck Jumps': {
    relaxed: pose({ torso: 80, arms: both<Limb>([-115, -110]), legs: both<Limb>([-65, -112, 0]) }),
    contracted: pose({ torso: 85, arms: both<Limb>([-40, -10]), legs: both<Limb>([55, -85, -40]), lift: 24 }),
  },
  'Burpees': {
    relaxed: pose({ ...HIGH_PLANK }),
    contracted: standing({ arms: both<Limb>([85, 88]), legs: both<Limb>([-90, -90, -60]), lift: 16 }),
  },
  'Wall Sit': {
    relaxed: standing({ props: [{ kind: 'wall', x: -10 }] }),
    contracted: pose({ torso: 90, legs: both(SEATED_LEG), props: [{ kind: 'wall', x: -10 }] }),
  },
  'Duck Walk': {
    relaxed: pose({ torso: 80, arms: both(FORWARD), legs: [[-15, -105, 0], [-60, -170, -20]] }),
    contracted: pose({ torso: 80, arms: both(FORWARD), legs: [[-60, -170, -20], [-15, -105, 0]] }),
  },
  'Squat Sit to Reach': {
    relaxed: front({ arms: HANDS_AT_CHEST, legs: [[215, -80], [-35, -100]] }),
    contracted: front({ arms: [[-110, -70], [95, 92]], legs: [[215, -80], [-35, -100]] }),
  },

  // ── Legs: hinges and lunges ──
  'Medicine Ball Deadlift': {
    relaxed: pose({ torso: 15, arms: both(DOWN), legs: both<Limb>([-10, -115, 0]), props: [{ kind: 'ball', at: { at: 'hands' } }] }),
    contracted: standing({ arms: both<Limb>([-85, -85]), props: [{ kind: 'ball', at: { at: 'hands', dx: 4 } }] }),
  },
  'Single Leg Bodyweight Deadlift': {
    relaxed: standing({ legs: [STAND, [-100, -75, -10]] }),
    contracted: pose({ torso: 10, arms: both(DOWN), legs: [[-88, -95, 0], [190, 190, -80]] }),
  },
  'Kettlebell Sumo Deadlift': {
    relaxed: front({ torsoScale: 0.55, arms: FRONT_DOWN, legs: [[200, -95], [-20, -85]], props: [kettlebell] }),
    contracted: front({ arms: FRONT_DOWN, legs: [[-110, -95], [-70, -85]], props: [kettlebell] }),
  },
  'Kettlebell Swings': {
    relaxed: pose({ torso: 32, arms: both<Limb>([-112, -112]), legs: both<Limb>([-72, -102, 0]), props: [kettlebell] }),
    contracted: standing({ arms: both<Limb>([-2, -2]), props: [kettlebell] }),
  },
  'Glute Ham Raise': {
    relaxed: pose({
      torso: 90, arms: both<Limb>([-60, 100]), legs: both(KNEEL_LEG), floorAt: -80,
      props: [{ kind: 'line', from: { at: 'knee0', dx: -10, dy: -9 }, to: { at: 'knee0', dx: 10, dy: -9 }, width: 6 }, { kind: 'line', from: { at: 'knee0', dy: -9 }, to: { at: 'knee0', dy: -39 } }, { kind: 'dot', at: { at: 'ankle0', dy: 9 }, r: 5 }],
    }),
    contracted: pose({
      torso: 0, arms: both<Limb>([-150, 10]), legs: both<Limb>([180, 180, 180]), floorAt: -39,
      props: [{ kind: 'line', from: { at: 'knee0', dx: -10, dy: -9 }, to: { at: 'knee0', dx: 10, dy: -9 }, width: 6 }, { kind: 'line', from: { at: 'knee0', dy: -9 }, to: { at: 'knee0', dy: -39 } }, { kind: 'dot', at: { at: 'ankle0', dy: 9 }, r: 5 }],
    }),
  },
  'Standing Knee Raise': {
    relaxed: standing(),
    contracted: standing({ legs: [[0, -90, -10], STAND] }),
  },
  'Lateral Mini-Band Walk': {
    relaxed: front({ arms: HANDS_ON_HIPS, legs: [[-100, -85], [-80, -95]], props: [{ kind: 'band', at: { at: 'ankle0' }, to: { at: 'ankle1' } }] }),
    contracted: front({ arms: HANDS_ON_HIPS, legs: [[-120, -100], [-60, -80]], props: [{ kind: 'band', at: { at: 'ankle0' }, to: { at: 'ankle1' } }] }),
  },
  'Standing Cable Abduction': {
    relaxed: front({ arms: [[-95, -92], [-40, -80]], legs: [[-97, -90], [-83, -90]], props: [cableTo(55, -82, 'hand1'), { kind: 'cable', from: { at: 'ankle0' }, to: { x: 55, y: -80 } }] }),
    contracted: front({ arms: [[-95, -92], [-40, -80]], legs: [[-125, -125], [-83, -90]], props: [cableTo(55, -82, 'hand1'), { kind: 'cable', from: { at: 'ankle0' }, to: { x: 55, y: -80 } }] }),
  },

  // ── Legs: glutes on the floor ──
  'Barbell Hip Thrust': HIP_THRUST([]),
  'Hip Thrust': HIP_THRUST([]),
  'Smith Machine Hip Thrust': HIP_THRUST([{ kind: 'rail', at: { at: 'hip' } }]),
  'Single Leg Glute Bridge': {
    relaxed: pose({ torso: 180, arms: both(FORWARD), legs: [[45, -60, 0], [45, 45, 30]] }),
    contracted: pose({ torso: 205, arms: both(FORWARD), legs: [[15, -80, 0], [25, 25, 20]] }),
  },
  'Bodyweight Frog Pump': FROG_PUMP([]),
  'Smith Machine Frog Pump': FROG_PUMP([plate(16, 'hip', 19), { kind: 'rail', at: { at: 'hip' } }]),
  'Band Seated Hip Abduction': {
    relaxed: front({ arms: HANDS_ON_HIPS, legs: [[-110, -90, undefined, 0.55], [-70, -90, undefined, 0.55]], props: [kneeBand, bench(-30, -14, 60)] }),
    contracted: front({ arms: HANDS_ON_HIPS, legs: [[-150, -95, undefined, 0.55], [-30, -85, undefined, 0.55]], props: [kneeBand, bench(-30, -14, 60)] }),
  },
  'Banded Clams': {
    relaxed: front({ torso: 180, arms: [[180, 180], [-5, -5]], legs: [[-15, -15, -60, 0.5, 0.9], [-55, 5, -60, 0.5, 0.9]], props: [kneeBand] }),
    contracted: front({ torso: 180, arms: [[180, 180], [-5, -5]], legs: [[-15, -15, -60, 0.5, 0.9], [35, -45, -60, 0.5, 0.9]], props: [kneeBand] }),
  },
  'Side Lying Leg Raise': {
    relaxed: front({ torso: 180, arms: [[180, 180], [-5, -5]], legs: [[0, 0, -60], [0, 0, -60]] }),
    contracted: front({ torso: 180, arms: [[180, 180], [-5, -5]], legs: [[0, 0, -60], [35, 35, -25]] }),
  },
  'Side Lying Hip Raise': {
    relaxed: front({ torso: 145, arms: [[-90, 0, undefined, 1, 0.4], [-15, -15]], legs: [[-8, -8, -60], [-8, -8, -60]] }),
    contracted: front({ torso: 165, arms: [[-90, 0, undefined, 1, 0.4], [80, 85]], legs: [[-18, -18, -60], [-18, -18, -60]] }),
  },
  // The near leg lifts out to the side, toward the viewer: its thigh looks short and the knee
  // comes up to hip height, with the shin still pointing back.
  'Fire Hydrants': {
    relaxed: pose({ torso: 12, legs: both(KNEEL_LEG) }),
    contracted: pose({ torso: 12, legs: [[-60, 180, 180, 0.3], KNEEL_LEG] }),
  },

  // ── All fours and planks ──
  'Bird Dog': {
    relaxed: pose({ torso: 12, legs: both(KNEEL_LEG) }),
    contracted: pose({ torso: 12, arms: [[5, 5], DOWN], legs: [KNEEL_LEG, [180, 180, 180]] }),
  },
  'Donkey Kicks': {
    relaxed: pose({ torso: 12, legs: both(KNEEL_LEG) }),
    contracted: pose({ torso: 12, legs: [[172, 85, 0], KNEEL_LEG] }),
  },
  'Groiners': {
    relaxed: pose({ ...HIGH_PLANK }),
    contracted: pose({ torso: 15, arms: both(DOWN), legs: [[-10, -115, 0], [195, 195, -80]] }),
  },
  'Mountain Climbers': {
    relaxed: pose({ ...HIGH_PLANK, legs: [[201, 201, -80], [-15, -150, -30]] }),
    contracted: pose({ ...HIGH_PLANK, legs: [[-15, -150, -30], [201, 201, -80]] }),
  },
  'Plank': {
    relaxed: pose({ torso: -10, arms: both<Limb>([-90, 0]), legs: both<Limb>([-120, 180, 180]) }),
    contracted: pose({ ...LOW_PLANK }),
  },
  'Plank Get Ups': {
    relaxed: pose({ ...LOW_PLANK }),
    contracted: pose({ ...HIGH_PLANK }),
  },

  // ── Back ──
  'Behind-Neck Pulldown': {
    relaxed: seated({ arms: both<Limb>([95, 95]), props: [cableTo(-5, 150), { kind: 'dot', at: { at: 'hands' }, r: 4 }, { kind: 'rect', x: 30, y: 7, w: 14, h: 6 }] }),
    contracted: seated({ arms: both(BEHIND_NECK), props: [cableTo(-5, 150), { kind: 'dot', at: { at: 'hands' }, r: 4 }, { kind: 'rect', x: 30, y: 7, w: 14, h: 6 }] }),
  },
  'Rope Pulldown': {
    relaxed: pose({ torso: 85, arms: both<Limb>([70, 70]), legs: both(KNEEL_LEG), props: [cableTo(45, 150)] }),
    contracted: pose({ torso: 85, arms: both<Limb>([-100, 60]), legs: both(KNEEL_LEG), props: [cableTo(45, 150)] }),
  },
  'Behind the Neck Pull Up': {
    relaxed: pose({ torso: 90, ground: false, arms: both(UP), legs: both<Limb>([-90, -90, -60]), props: [pullUpBar] }),
    contracted: pose({ torso: 90, ground: false, lift: 58, arms: both(BEHIND_NECK), legs: both<Limb>([-95, -120, -60]), props: [pullUpBar] }),
  },
  'Dumbbell Bent Over Rows': {
    relaxed: pose({ torso: 40, arms: both(DOWN), legs: both<Limb>([-80, -100, 0]), props: [dumbbell] }),
    contracted: pose({ torso: 40, arms: both<Limb>([200, -90]), legs: both<Limb>([-80, -100, 0]), props: [dumbbell] }),
  },
  'Barbell Sumo Deadlift': {
    relaxed: front({ torsoScale: 0.4, arms: FRONT_DOWN, legs: [[200, -95], [-20, -85]], props: [{ kind: 'barbell', at: { at: 'hands' }, half: 44 }] }),
    contracted: front({ arms: FRONT_DOWN, legs: [[-112, -95], [-68, -85]], props: [{ kind: 'barbell', at: { at: 'hands' }, half: 44 }] }),
  },
  'Trap Bar Deadlift': {
    relaxed: pose({ torso: 30, arms: both(DOWN), legs: both<Limb>([-25, -115, 0]), props: [plate(18)] }),
    contracted: standing({ props: [plate(18)] }),
  },
  'Face Pull': {
    relaxed: standing({ arms: both<Limb>([12, 12]), props: [cableTo(95, 72)] }),
    contracted: standing({ arms: both<Limb>([170, 30]), props: [cableTo(95, 72)] }),
  },

  // ── Abs ──
  'Hanging Leg Raise': {
    relaxed: pose({ torso: 90, ground: false, arms: both(UP), legs: both<Limb>([-90, -90, -60]), props: [pullUpBar] }),
    contracted: pose({ torso: 95, ground: false, arms: both(UP), legs: both<Limb>([0, 0, 60]), props: [pullUpBar] }),
  },
  'Crunch Machine': {
    relaxed: seated({ torso: 95, arms: both<Limb>([-80, 95]), props: [{ kind: 'line', from: { x: -14, y: -4 }, to: { x: -20, y: 52 } }] }),
    contracted: seated({ torso: 50, arms: both<Limb>([-100, 70]), props: [{ kind: 'line', from: { x: -14, y: -4 }, to: { x: -20, y: 52 } }] }),
  },
  'Long Arm Crunch': {
    relaxed: pose({ torso: 180, arms: both<Limb>([180, 180]), legs: both<Limb>([50, -60, 0]) }),
    contracted: pose({ torso: 160, head: 150, arms: both<Limb>([150, 150]), legs: both<Limb>([50, -60, 0]) }),
  },

  // ── Arms ──
  'Standing High Pulley Cable Curl': {
    relaxed: front({ arms: [[180, 180], [0, 0]], props: [cableTo(-88, 62, 'hand0'), cableTo(88, 62, 'hand1')] }),
    contracted: front({ arms: [[180, 80], [0, 100]], props: [cableTo(-88, 62, 'hand0'), cableTo(88, 62, 'hand1')] }),
  },
  'Seated Barbell Wrist Curl': WRIST(-70, 45),
  'Seated Barbell Wrist Extension': WRIST(-55, 35),
  'Reverse Barbell Curl': {
    relaxed: standing({ arms: both<Limb>([-88, -85]), props: [plate(13)] }),
    contracted: standing({ arms: both<Limb>([-92, 80]), props: [plate(13)] }),
  },
};
