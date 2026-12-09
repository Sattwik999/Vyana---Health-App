/**
 * Turns an exercise pose (joint angles plus equipment) into simple shapes for a figure drawing.
 * Pure, so it can be tested and previewed outside the app; ExerciseFigure draws the shapes.
 *
 * Angles are in degrees, absolute: 0 points right (the way a side-view figure faces),
 * 90 up, 180 left, -90 down. Authoring is in "world" units with y pointing up and the hip at
 * the origin; the figure is then placed so its lowest point stands on the floor (y = 0).
 */

export type Vec = { x: number; y: number };

/**
 * [upper angle, lower angle, end angle (foot or hand, optional), upper scale, lower scale].
 * Scales below 1 shorten a segment that points toward the viewer (a shin seen from behind).
 */
export type Limb = [number, number, number?, number?, number?];

export type Anchor =
  | 'hip' | 'shoulder' | 'head' | 'chest' | 'back' | 'nape'
  | 'elbow0' | 'elbow1' | 'hand0' | 'hand1' | 'hands' | 'finger0' | 'finger1'
  | 'knee0' | 'knee1' | 'knees' | 'ankle0' | 'ankle1' | 'ankles' | 'toe0' | 'toe1';

/** A point: a body anchor (plus offset), or a position relative to the hip. */
export type Point = { at: Anchor; dx?: number; dy?: number } | { x: number; y: number };

export type Prop =
  /** Barbell seen end-on (side view): a plate. */
  | { kind: 'plate'; at: Point; r?: number }
  /** Barbell seen from the front: a bar with plates at both ends. */
  | { kind: 'barbell'; at: Point; half?: number }
  | { kind: 'dumbbell'; at: Point }
  | { kind: 'kettlebell'; at: Point }
  | { kind: 'ball'; at: Point; r?: number }
  /** Pull-up bar or handle seen end-on. */
  | { kind: 'dot'; at: Point; r?: number }
  /** Resistance band: a ring around one point, or a band stretched between two. */
  | { kind: 'band'; at: Point; to?: Point }
  /** Cable from a handle to a pulley. */
  | { kind: 'cable'; from: Point; to: Point }
  | { kind: 'line'; from: Point; to: Point; width?: number }
  /** Bench, pad or seat, relative to the hip; legs reach down to the floor. */
  | { kind: 'rect'; x: number; y: number; w: number; h: number; legs?: boolean }
  | { kind: 'wall'; x: number }
  /** Smith machine rail through a point. */
  | { kind: 'rail'; at: Point };

export type FigurePose = {
  /** 'side' (default): limbs 0 are near the viewer. 'front': limbs 0 are on the left of the picture. */
  view?: 'side' | 'front';
  /** Hip → shoulder. */
  torso: number;
  /** Shoulder → head; defaults to the torso angle. */
  head?: number;
  arms: [Limb, Limb];
  legs: [Limb, Limb];
  props?: Prop[];
  /** False for hanging poses: no floor, and the figure isn't moved. */
  ground?: boolean;
  /** Height above the floor, for jumps; for hanging poses, how far the body has risen. */
  lift?: number;
  /** Shortens the torso when it leans toward or away from the viewer (front and rear views). */
  torsoScale?: number;
  /** Floor height relative to the hip, when the lowest point isn't on the floor (kneeling on a pad). */
  floorAt?: number;
};

export type Tone = 'body' | 'far' | 'gear' | 'accent' | 'floor';

export type Shape =
  | { kind: 'line'; x1: number; y1: number; x2: number; y2: number; width: number; tone: Tone }
  | { kind: 'circle'; cx: number; cy: number; r: number; tone: Tone; fill: boolean; width?: number }
  | { kind: 'poly'; points: Vec[]; tone: Tone }
  | { kind: 'rect'; x: number; y: number; w: number; h: number; tone: Tone; width: number };

/** Box in drawing coordinates (y down), for an SVG viewBox. */
export type Box = { x: number; y: number; w: number; h: number };

// Proportions of an adult: arms (to the wrist) about 0.7 of the leg, torso about 0.6.
const LEN = { torso: 50, neck: 19, head: 9.5, upper: 30, fore: 27, hand: 8, thigh: 41, shin: 39, foot: 11 };
// Pictogram style: bold limbs, a torso wider at the chest, and a separate round head.
const WIDTH = { limb: 8, thigh: 10, chest: 8.5, waist: 6.5, gear: 3.5, floor: 2 };
const FRONT = { shoulder: 12, hip: 8 };

const rad = (deg: number) => (deg * Math.PI) / 180;
const step = (p: Vec, angle: number, len: number): Vec => ({
  x: p.x + Math.cos(rad(angle)) * len,
  y: p.y + Math.sin(rad(angle)) * len,
});
const mid = (a: Vec, b: Vec): Vec => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });

type Skeleton = {
  hip: Vec; shoulder: Vec; head: Vec;
  hips: [Vec, Vec]; shoulders: [Vec, Vec];
  elbows: [Vec, Vec]; hands: [Vec, Vec]; fingers: [Vec | null, Vec | null];
  knees: [Vec, Vec]; ankles: [Vec, Vec]; toes: [Vec, Vec];
};

function skeleton(pose: FigurePose): Skeleton {
  const front = pose.view === 'front';
  const hip = { x: 0, y: 0 };
  const shoulder = step(hip, pose.torso, LEN.torso * (pose.torsoScale ?? 1));
  const head = step(shoulder, pose.head ?? pose.torso, LEN.neck * Math.max(pose.torsoScale ?? 1, 0.6));
  // In front view, shoulders and hips are spread across the body.
  const across = pose.torso - 90;
  const spread = (c: Vec, half: number): [Vec, Vec] =>
    front ? [step(c, across + 180, half), step(c, across, half)] : [c, c];
  const shoulders = spread(shoulder, FRONT.shoulder);
  const hips = spread(hip, FRONT.hip);
  const arm = (i: 0 | 1) => {
    const [u, f, h, us = 1, fs = 1] = pose.arms[i];
    const elbow = step(shoulders[i], u, LEN.upper * us);
    const hand = step(elbow, f, LEN.fore * fs);
    return { elbow, hand, finger: h === undefined ? null : step(hand, h, LEN.hand) };
  };
  const leg = (i: 0 | 1) => {
    const [t, s, f, ts = 1, ss = 1] = pose.legs[i];
    const knee = step(hips[i], t, LEN.thigh * ts);
    const ankle = step(knee, s, LEN.shin * ss);
    const footAngle = f ?? (front ? (i === 0 ? 195 : -15) : 0);
    return { knee, ankle, toe: step(ankle, footAngle, front ? LEN.foot * 0.6 : LEN.foot) };
  };
  const a0 = arm(0), a1 = arm(1), l0 = leg(0), l1 = leg(1);
  return {
    hip, shoulder, head, hips, shoulders,
    elbows: [a0.elbow, a1.elbow], hands: [a0.hand, a1.hand], fingers: [a0.finger, a1.finger],
    knees: [l0.knee, l1.knee], ankles: [l0.ankle, l1.ankle], toes: [l0.toe, l1.toe],
  };
}

function anchor(s: Skeleton, pose: FigurePose, name: Anchor): Vec {
  switch (name) {
    case 'hip': return s.hip;
    case 'shoulder': return s.shoulder;
    case 'head': return s.head;
    case 'chest': return step(s.hip, pose.torso, LEN.torso * 0.72);
    // Just behind the shoulders / head, where a bar rests on the upper back or behind the neck.
    case 'back': return step(s.shoulder, pose.torso + 90, 7);
    case 'nape': return step(s.head, pose.torso + 90, LEN.head + 5);
    case 'elbow0': return s.elbows[0];
    case 'elbow1': return s.elbows[1];
    case 'hand0': return s.hands[0];
    case 'hand1': return s.hands[1];
    case 'hands': return mid(s.hands[0], s.hands[1]);
    case 'finger0': return s.fingers[0] ?? s.hands[0];
    case 'finger1': return s.fingers[1] ?? s.hands[1];
    case 'knee0': return s.knees[0];
    case 'knee1': return s.knees[1];
    case 'knees': return mid(s.knees[0], s.knees[1]);
    case 'ankle0': return s.ankles[0];
    case 'ankle1': return s.ankles[1];
    case 'ankles': return mid(s.ankles[0], s.ankles[1]);
    case 'toe0': return s.toes[0];
    case 'toe1': return s.toes[1];
  }
}

/** Shapes in world coordinates (y up), before placing on the floor. */
function worldShapes(pose: FigurePose): { shapes: Shape[]; benches: Shape[]; body: Vec[] } {
  const s = skeleton(pose);
  const front = pose.view === 'front';
  const point = (p: Point): Vec =>
    'at' in p ? { x: anchor(s, pose, p.at).x + (p.dx ?? 0), y: anchor(s, pose, p.at).y + (p.dy ?? 0) } : p;
  const line = (a: Vec, b: Vec, width: number, tone: Tone): Shape => ({ kind: 'line', x1: a.x, y1: a.y, x2: b.x, y2: b.y, width, tone });
  const circle = (c: Vec, r: number, tone: Tone, fill: boolean, width = WIDTH.gear): Shape => ({ kind: 'circle', cx: c.x, cy: c.y, r, tone, fill, width });

  const behind: Shape[] = [];
  const inFront: Shape[] = [];
  // Benches and pads whose legs reach the floor.
  const benches: Shape[] = [];
  for (const prop of pose.props ?? []) {
    switch (prop.kind) {
      case 'plate': inFront.push(circle(point(prop.at), prop.r ?? 13, 'gear', false), circle(point(prop.at), 2.5, 'gear', true)); break;
      case 'barbell': {
        const c = point(prop.at), half = prop.half ?? 34;
        inFront.push(line({ x: c.x - half - 6, y: c.y }, { x: c.x + half + 6, y: c.y }, 3, 'gear'));
        for (const side of [-1, 1]) {
          inFront.push({ kind: 'rect', x: c.x + side * half - 2.5, y: c.y - 12, w: 5, h: 24, tone: 'gear', width: WIDTH.gear });
        }
        break;
      }
      case 'dumbbell': inFront.push(circle(point(prop.at), 5.5, 'gear', false)); break;
      case 'kettlebell': {
        const c = point(prop.at);
        const bell = circle({ x: c.x, y: c.y - 10 }, 8, 'gear', false);
        inFront.push(line({ x: c.x - 3, y: c.y }, { x: c.x + 3, y: c.y }, WIDTH.gear, 'gear'), bell);
        break;
      }
      case 'ball': inFront.push(circle(point(prop.at), prop.r ?? 10, 'gear', false)); break;
      case 'dot': inFront.push(circle(point(prop.at), prop.r ?? 3.5, 'gear', true)); break;
      case 'band':
        if (prop.to) inFront.push(line(point(prop.at), point(prop.to), 3, 'accent'));
        else inFront.push(circle(point(prop.at), 5.5, 'accent', false, 2.5));
        break;
      case 'cable': {
        const a = point(prop.from), b = point(prop.to);
        behind.push(line(a, b, 1.6, 'gear'), circle(b, 3.5, 'gear', true));
        break;
      }
      case 'line': behind.push(line(point(prop.from), point(prop.to), prop.width ?? WIDTH.gear, 'gear')); break;
      case 'rect': {
        const r: Shape = { kind: 'rect', x: prop.x, y: prop.y, w: prop.w, h: prop.h, tone: 'gear', width: WIDTH.gear };
        behind.push(r);
        if (prop.legs) benches.push(r);
        break;
      }
      case 'wall': case 'rail': break; // drawn after placing, as they reach the floor
    }
  }

  const tone0: Tone = 'body';
  const tone1: Tone = front ? 'body' : 'far';
  const limbs = (i: 0 | 1, tone: Tone): Shape[] => {
    const out = [
      line(s.shoulders[i], s.elbows[i], WIDTH.limb, tone),
      line(s.elbows[i], s.hands[i], WIDTH.limb, tone),
      line(s.hips[i], s.knees[i], WIDTH.thigh, tone),
      line(s.knees[i], s.ankles[i], WIDTH.limb, tone),
      line(s.ankles[i], s.toes[i], WIDTH.limb - 1, tone),
    ];
    const finger = s.fingers[i];
    if (finger) out.push(line(s.hands[i], finger, WIDTH.limb - 1.5, tone));
    return out;
  };
  const side = pose.torso + 90;
  const torso: Shape[] = front
    ? [
        { kind: 'poly', points: [s.shoulders[0], s.shoulders[1], s.hips[1], s.hips[0]], tone: 'body' },
        line(s.shoulders[0], s.shoulders[1], WIDTH.limb, 'body'),
        line(s.hips[0], s.hips[1], WIDTH.thigh, 'body'),
        circle(s.head, LEN.head, 'body', true),
      ]
    : [
        {
          kind: 'poly', tone: 'body',
          points: [step(s.hip, side, WIDTH.waist), step(s.shoulder, side, WIDTH.chest), step(s.shoulder, side + 180, WIDTH.chest), step(s.hip, side + 180, WIDTH.waist)],
        },
        circle(s.shoulder, WIDTH.chest, 'body', true),
        circle(s.hip, WIDTH.waist, 'body', true),
        circle(s.head, LEN.head, 'body', true),
      ];

  const shapes = [...behind, ...limbs(1, tone1), ...torso, ...limbs(0, tone0), ...inFront];
  const body = [s.hip, s.shoulder, ...s.elbows, ...s.hands, ...s.knees, ...s.ankles, ...s.toes,
    ...(s.fingers.filter(Boolean) as Vec[]), { x: s.head.x, y: s.head.y - LEN.head + WIDTH.limb / 2 }];
  return { shapes, benches, body };
}

function lowest(shapes: Shape[]): number {
  let min = Infinity;
  for (const sh of shapes) {
    if (sh.kind === 'line') min = Math.min(min, sh.y1 - sh.width / 2, sh.y2 - sh.width / 2);
    else if (sh.kind === 'circle') min = Math.min(min, sh.cy - sh.r - (sh.fill ? 0 : (sh.width ?? 0) / 2));
    else if (sh.kind === 'rect') min = Math.min(min, sh.y);
    else for (const p of sh.points) min = Math.min(min, p.y);
  }
  return min;
}

function bounds(shapes: Shape[]): Box {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  const add = (x: number, y: number, pad: number) => {
    x0 = Math.min(x0, x - pad); x1 = Math.max(x1, x + pad); y0 = Math.min(y0, y - pad); y1 = Math.max(y1, y + pad);
  };
  for (const sh of shapes) {
    if (sh.kind === 'line') { add(sh.x1, sh.y1, sh.width / 2); add(sh.x2, sh.y2, sh.width / 2); }
    else if (sh.kind === 'circle') add(sh.cx, sh.cy, sh.r + (sh.width ?? 0) / 2);
    else if (sh.kind === 'rect') { add(sh.x, sh.y, sh.width / 2); add(sh.x + sh.w, sh.y + sh.h, sh.width / 2); }
    else for (const p of sh.points) add(p.x, p.y, 0);
  }
  return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
}

/**
 * The shapes of a figure in drawing coordinates (y down), standing on the floor, and the box
 * around them. The floor line is drawn only under the figure.
 */
export function figureShapes(pose: FigurePose): { shapes: Shape[]; box: Box } {
  const { shapes, benches, body } = worldShapes(pose);
  const grounded = pose.ground !== false;
  // Stand the lowest point of the body, or of round gear (a plate or kettlebell on the floor), at y = 0.
  const bodyLow = Math.min(...body.map((p) => p.y)) - WIDTH.limb / 2;
  const gearLow = lowest(shapes.filter((sh) => sh.tone === 'gear' && sh.kind === 'circle'));
  const shift = (grounded ? -(pose.floorAt ?? Math.min(bodyLow, gearLow)) : 0) + (pose.lift ?? 0);
  const placed: Shape[] = shapes.map((sh) => {
    if (sh.kind === 'line') return { ...sh, y1: sh.y1 + shift, y2: sh.y2 + shift };
    if (sh.kind === 'circle') return { ...sh, cy: sh.cy + shift };
    if (sh.kind === 'rect') return { ...sh, y: sh.y + shift };
    return { ...sh, points: sh.points.map((p) => ({ x: p.x, y: p.y + shift })) };
  });

  // Gear that stands on the floor: bench legs, walls, Smith rails.
  const extra: Shape[] = [];
  for (const r of benches) {
    if (r.kind !== 'rect') continue;
    const y = r.y + shift;
    if (y > 0) for (const x of [r.x + 4, r.x + r.w - 4]) extra.push({ kind: 'line', x1: x, y1: y, x2: x, y2: 0, width: WIDTH.gear, tone: 'gear' });
  }
  const top = Math.max(...placed.map((sh) => (sh.kind === 'line' ? Math.max(sh.y1, sh.y2) : sh.kind === 'circle' ? sh.cy + sh.r : sh.kind === 'rect' ? sh.y + sh.h : Math.max(...sh.points.map((p) => p.y)))));
  const s = skeleton(pose);
  for (const prop of pose.props ?? []) {
    if (prop.kind === 'wall') extra.push({ kind: 'line', x1: prop.x, y1: 0, x2: prop.x, y2: top + 10, width: WIDTH.gear, tone: 'gear' });
    if (prop.kind === 'rail') {
      const p = 'at' in prop.at ? anchor(s, pose, prop.at.at) : prop.at;
      const x = p.x + ('at' in prop.at ? prop.at.dx ?? 0 : 0);
      extra.push({ kind: 'line', x1: x, y1: 0, x2: x, y2: top + 12, width: 2, tone: 'gear' });
    }
  }
  const all = [...extra, ...placed];
  const box0 = bounds(all);
  if (grounded) {
    all.unshift({ kind: 'line', x1: box0.x - 6, y1: -WIDTH.floor / 2, x2: box0.x + box0.w + 6, y2: -WIDTH.floor / 2, width: WIDTH.floor, tone: 'floor' });
  }
  // Flip to y down for drawing.
  const flipped: Shape[] = all.map((sh) => {
    if (sh.kind === 'line') return { ...sh, y1: -sh.y1, y2: -sh.y2 };
    if (sh.kind === 'circle') return { ...sh, cy: -sh.cy };
    if (sh.kind === 'rect') return { ...sh, y: -(sh.y + sh.h) };
    return { ...sh, points: sh.points.map((p) => ({ x: p.x, y: -p.y })) };
  });
  const box = bounds(flipped);
  const pad = 4;
  return { shapes: flipped, box: { x: box.x - pad, y: box.y - pad, w: box.w + pad * 2, h: box.h + pad * 2 } };
}

/** A box holding both boxes, so two poses are drawn at the same scale. */
export function unionBox(a: Box, b: Box): Box {
  const x = Math.min(a.x, b.x), y = Math.min(a.y, b.y);
  return { x, y, w: Math.max(a.x + a.w, b.x + b.w) - x, h: Math.max(a.y + a.h, b.y + b.h) - y };
}
