import { useMemo } from 'react';
import Svg, { Circle, Line, Polygon, Rect } from 'react-native-svg';

import { colors } from '../constants/theme';
import { figureShapes, type Box, type FigurePose, type Tone } from '../utils/figureGeometry';

const TONE: Record<Tone, string> = {
  body: '#ECECEC',
  far: '#80868F',
  gear: '#9AA4B2',
  accent: colors.primary,
  floor: 'rgba(255,255,255,0.18)',
};

type Props = {
  pose: FigurePose;
  /** Shared box, so two poses of one exercise are drawn at the same scale. */
  box?: Box;
  width: number | `${number}%`;
  height: number;
  accessibilityLabel?: string;
};

/** A figure drawing of an exercise position, drawn from pose data (see exerciseFigures.ts). */
export function ExerciseFigure({ pose, box, width, height, accessibilityLabel }: Props) {
  const drawing = useMemo(() => figureShapes(pose), [pose]);
  const b = box ?? drawing.box;
  return (
    <Svg
      width={width}
      height={height}
      viewBox={`${b.x} ${b.y} ${b.w} ${b.h}`}
      accessibilityLabel={accessibilityLabel}
    >
      {drawing.shapes.map((s, i) => {
        const color = TONE[s.tone];
        switch (s.kind) {
          case 'line':
            return <Line key={i} x1={s.x1} y1={s.y1} x2={s.x2} y2={s.y2} stroke={color} strokeWidth={s.width} strokeLinecap="round" />;
          case 'circle':
            return s.fill
              ? <Circle key={i} cx={s.cx} cy={s.cy} r={s.r} fill={color} />
              : <Circle key={i} cx={s.cx} cy={s.cy} r={s.r} fill="none" stroke={color} strokeWidth={s.width} />;
          case 'rect':
            return <Rect key={i} x={s.x} y={s.y} width={s.w} height={s.h} rx={2} fill="none" stroke={color} strokeWidth={s.width} />;
          case 'poly':
            return (
              <Polygon
                key={i}
                points={s.points.map((p) => `${p.x},${p.y}`).join(' ')}
                fill={color}
                stroke={color}
                strokeWidth={2}
                strokeLinejoin="round"
              />
            );
        }
      })}
    </Svg>
  );
}
