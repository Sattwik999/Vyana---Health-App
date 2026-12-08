import type { ImageSourcePropType } from 'react-native';

/**
 * Cover photos for workout plans, bundled so they show offline.
 * Photos from Unsplash (Unsplash License); see assets/plan-covers/CREDITS.md.
 */
export type PlanCover = 'ppl' | 'upperLower' | 'strength' | 'beginner' | 'fatLoss';

const PLAN_COVERS: Record<PlanCover, ImageSourcePropType> = {
  ppl: require('../../assets/plan-covers/ppl.jpg'),
  upperLower: require('../../assets/plan-covers/upper-lower.jpg'),
  strength: require('../../assets/plan-covers/strength.jpg'),
  beginner: require('../../assets/plan-covers/beginner.jpg'),
  fatLoss: require('../../assets/plan-covers/fat-loss.jpg'),
};

/** The cover used for plans the user makes. */
export const CUSTOM_PLAN_COVER: PlanCover = 'ppl';

export function planCoverImage(cover: PlanCover): ImageSourcePropType {
  return PLAN_COVERS[cover] ?? PLAN_COVERS[CUSTOM_PLAN_COVER];
}
