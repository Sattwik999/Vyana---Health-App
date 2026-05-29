import type { NavigatorScreenParams } from '@react-navigation/native';

export type BottomTabParamList = {
  Dashboard: undefined;
  Routine: undefined;
  Gym: undefined;
  Nutrition: undefined;
  Wellness: undefined;
};

export type RootStackParamList = {
  HomeTabs: NavigatorScreenParams<BottomTabParamList>;
  AIChat: undefined;
};
