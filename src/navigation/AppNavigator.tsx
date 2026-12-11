import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { NavigationContainer } from '@react-navigation/native';

import { LoadingIndicator } from '../components/LoadingIndicator';
import { navigationTheme } from '../constants/theme';
import { AIChatScreen } from '../screens/AIChatScreen';
import { ChatHistoryListScreen } from '../screens/ChatHistoryListScreen';
import { ChatHistoryDetailScreen } from '../screens/ChatHistoryDetailScreen';
import { CreateWorkoutPlanScreen } from '../screens/CreateWorkoutPlanScreen';
import { ExploreRoutinesScreen } from '../screens/ExploreRoutinesScreen';
import { OnboardingScreen } from '../screens/OnboardingScreen';
import { PomodoroScreen } from '../screens/PomodoroScreen';
import { SavedWorkoutsScreen } from '../screens/SavedWorkoutsScreen';
import { EditProfileScreen } from '../screens/EditProfileScreen';
import { ExerciseHistoryScreen } from '../screens/ExerciseHistoryScreen';
import { WelcomeScreen } from '../screens/WelcomeScreen';
import { WorkoutPlanDetailScreen } from '../screens/WorkoutPlanDetailScreen';
import { WorkoutPlansScreen } from '../screens/WorkoutPlansScreen';
import { TabNavigator } from './TabNavigator';
import type { RootStackParamList } from './types';
import { getUserProfile, initializeDatabase } from '../services/offlineDatabase';
import { initChatTables } from '../services/chatHistoryService';
import { useRoutineStore } from '../store/useRoutineStore';
import { useSavedWorkoutStore } from '../store/useSavedWorkoutStore';
import { useWorkoutPlanStore } from '../store/useWorkoutPlanStore';
import { useWorkoutStore } from '../store/useWorkoutStore';
import { useUserStore } from '../store/useUserStore';

const Stack = createNativeStackNavigator<RootStackParamList>();

export function AppNavigator() {
  const [showSplash, setShowSplash] = useState(true);
  const [ready, setReady] = useState(false);
  const [profileComplete, setProfileComplete] = useState(false);
  const setFromProfile = useUserStore((s) => s.setFromProfile);

  useEffect(() => {
    let mounted = true;

    const bootstrap = async () => {
      await initializeDatabase();
      await initChatTables();
      // Load saved tasks and workouts before any screen shows them.
      await Promise.all([
        useRoutineStore.getState().loadTasks(),
        useWorkoutStore.getState().loadWorkouts(),
        useSavedWorkoutStore.getState().loadSavedWorkouts(),
        useWorkoutPlanStore.getState().loadPlans(),
      ]);
      const profile = await getUserProfile();

      if (!mounted) {
        return;
      }

      if (profile?.isProfileComplete) {
        // Load the saved name, photo and goals into Zustand for every screen.
        setFromProfile(profile);
      }

      setProfileComplete(Boolean(profile?.isProfileComplete));
      setReady(true);
    };

    void bootstrap();

    return () => {
      mounted = false;
    };
  }, []);

  if (showSplash) {
    return <WelcomeScreen onComplete={() => setShowSplash(false)} />;
  }

  if (!ready) {
    return (
      <View
        style={{
          flex: 1,
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: navigationTheme.colors.background,
        }}
      >
        <LoadingIndicator />
      </View>
    );
  }

  if (!profileComplete) {
    return <OnboardingScreen onComplete={() => setProfileComplete(true)} />;
  }

  return (
    <NavigationContainer theme={navigationTheme}>
      <Stack.Navigator
        screenOptions={{
          headerStyle: {
            backgroundColor: navigationTheme.colors.card,
          },
          headerTintColor: navigationTheme.colors.text,
          headerTitleStyle: {
            fontFamily: 'Poppins_600SemiBold',
          },
          contentStyle: {
            backgroundColor: navigationTheme.colors.background,
          },
        }}
      >
        <Stack.Screen
          name="HomeTabs"
          component={TabNavigator}
          options={{
            headerShown: false,
          }}
        />
        <Stack.Screen
          name="AIChat"
          component={AIChatScreen}
          options={{
            title: 'AI Chat',
          }}
        />
        <Stack.Screen
          name="ChatHistory"
          component={ChatHistoryListScreen}
          options={{ headerShown: false }}
        />
        <Stack.Screen
          name="ChatHistoryDetail"
          component={ChatHistoryDetailScreen}
          options={{ headerShown: false }}
        />
        <Stack.Screen
          name="Pomodoro"
          component={PomodoroScreen}
          options={{ headerShown: false }}
        />
        <Stack.Screen
          name="WorkoutPlans"
          component={WorkoutPlansScreen}
          options={{ headerShown: false }}
        />
        <Stack.Screen
          name="ExploreRoutines"
          component={ExploreRoutinesScreen}
          options={{ headerShown: false }}
        />
        <Stack.Screen
          name="CreateWorkoutPlan"
          component={CreateWorkoutPlanScreen}
          options={{ headerShown: false }}
        />
        <Stack.Screen
          name="WorkoutPlanDetail"
          component={WorkoutPlanDetailScreen}
          options={{ headerShown: false }}
        />
        <Stack.Screen
          name="SavedWorkouts"
          component={SavedWorkoutsScreen}
          options={{ headerShown: false }}
        />
        <Stack.Screen
          name="ExerciseHistory"
          component={ExerciseHistoryScreen}
          options={{ headerShown: false }}
        />
        <Stack.Screen
          name="EditProfile"
          component={EditProfileScreen}
          options={{ headerShown: false }}
        />
      </Stack.Navigator>
    </NavigationContainer>
  );
}
