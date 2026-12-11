import type { NavigatorScreenParams } from '@react-navigation/native';

export type BottomTabParamList = {
  Dashboard: undefined;
  Routine: undefined;
  Gym: undefined;
  Profile: undefined;
  Wellness: undefined;
};

export type RootStackParamList = {
  HomeTabs: NavigatorScreenParams<BottomTabParamList>;
  /** draft: text to start the message with, e.g. "For lunch I had ". */
  AIChat: { draft?: string } | undefined;
  ChatHistory: undefined;
  ChatHistoryDetail: { sessionId: string };
  Pomodoro: undefined;
  WorkoutPlans: undefined;
  ExploreRoutines: undefined;
  CreateWorkoutPlan: undefined;
  WorkoutPlanDetail: { planId: string };
  /** 'history' lists every finished workout; otherwise the ones the user saved. */
  SavedWorkouts: { mode?: 'history' } | undefined;
  EditProfile: undefined;
  /** One exercise's records, chart and history. */
  ExerciseHistory: { name: string };
};
