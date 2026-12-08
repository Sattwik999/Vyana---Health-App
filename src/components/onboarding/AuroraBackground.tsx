import { StyleSheet, View, useWindowDimensions } from 'react-native';
import Svg, { Circle, Defs, Line, Path, RadialGradient, Stop } from 'react-native-svg';

type Glow = {
  /** Centre and radius as fractions of the screen width/height. */
  x: number;
  y: number;
  r: number;
  color: string;
  opacity: number;
};

const GLOWS: Record<'hero' | 'calm', Glow[]> = {
  hero: [
    { x: 0.15, y: 0.12, r: 0.75, color: '#06B6D4', opacity: 0.32 },
    { x: 0.95, y: 0.3, r: 0.7, color: '#818CF8', opacity: 0.3 },
    { x: 0.5, y: 0.7, r: 0.8, color: '#3B82F6', opacity: 0.16 },
  ],
  calm: [
    { x: 0.95, y: 0.02, r: 0.7, color: '#818CF8', opacity: 0.22 },
    { x: 0.05, y: 0.25, r: 0.6, color: '#06B6D4', opacity: 0.14 },
  ],
};

const GRID_SIZE = 34;

/** Soft colour glows over a faint grid, behind the onboarding screens. */
export function AuroraBackground({ variant = 'calm' }: { variant?: 'hero' | 'calm' }) {
  const { width, height } = useWindowDimensions();
  const glows = GLOWS[variant];

  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      <Svg width={width} height={height}>
        <Defs>
          {glows.map((glow, index) => (
            <RadialGradient key={index} id={`glow-${variant}-${index}`} cx="50%" cy="50%" r="50%">
              <Stop offset="0" stopColor={glow.color} stopOpacity={glow.opacity} />
              <Stop offset="1" stopColor={glow.color} stopOpacity={0} />
            </RadialGradient>
          ))}
        </Defs>

        {Array.from({ length: Math.ceil(width / GRID_SIZE) }, (_, i) => (
          <Line key={`v${i}`} x1={i * GRID_SIZE} y1={0} x2={i * GRID_SIZE} y2={height} stroke="#FFFFFF" strokeOpacity={0.035} />
        ))}
        {Array.from({ length: Math.ceil(height / GRID_SIZE) }, (_, i) => (
          <Line key={`h${i}`} x1={0} y1={i * GRID_SIZE} x2={width} y2={i * GRID_SIZE} stroke="#FFFFFF" strokeOpacity={0.035} />
        ))}

        {glows.map((glow, index) => (
          <Circle
            key={index}
            cx={glow.x * width}
            cy={glow.y * height}
            r={glow.r * width}
            fill={`url(#glow-${variant}-${index})`}
          />
        ))}
      </Svg>
    </View>
  );
}

/** A soft four-point sparkle, the hero image on the welcome screen. */
export function HeroSparkle({ size = 220 }: { size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 200 200">
      <Defs>
        <RadialGradient id="sparkle-fill" cx="50%" cy="50%" r="50%">
          <Stop offset="0" stopColor="#FFFFFF" stopOpacity={0.95} />
          <Stop offset="0.25" stopColor="#A5F3FC" stopOpacity={0.85} />
          <Stop offset="0.6" stopColor="#818CF8" stopOpacity={0.55} />
          <Stop offset="1" stopColor="#3B82F6" stopOpacity={0} />
        </RadialGradient>
        <RadialGradient id="sparkle-halo" cx="50%" cy="50%" r="50%">
          <Stop offset="0" stopColor="#67E8F9" stopOpacity={0.35} />
          <Stop offset="1" stopColor="#67E8F9" stopOpacity={0} />
        </RadialGradient>
      </Defs>
      <Circle cx={100} cy={100} r={70} fill="url(#sparkle-halo)" />
      <Path
        d="M100 0 C106 72 128 94 200 100 C128 106 106 128 100 200 C94 128 72 106 0 100 C72 94 94 72 100 0 Z"
        fill="url(#sparkle-fill)"
      />
    </Svg>
  );
}
