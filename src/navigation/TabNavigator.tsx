import { MaterialCommunityIcons } from '@expo/vector-icons';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import type { ComponentProps } from 'react';

import { colors } from '../constants/theme';
import GlassTabBar from '../components/GlassTabBar';
import { DashboardScreen } from '../screens/DashboardScreen';
import { GymScreen } from '../screens/GymScreen';
import { ProfileScreen } from '../screens/ProfileScreen';
import { RoutineScreen } from '../screens/RoutineScreen';
import { WellnessScreen } from '../screens/WellnessScreen';
import type { BottomTabParamList } from './types';

const Tab = createBottomTabNavigator<BottomTabParamList>();
type IconName = ComponentProps<typeof MaterialCommunityIcons>['name'];

const iconByRoute: Record<keyof BottomTabParamList, IconName> = {
  Dashboard: 'view-dashboard-outline',
  Routine: 'checkbox-marked-circle-outline',
  Gym: 'weight-lifter',
  Profile: 'account-circle-outline',
  Wellness: 'meditation',
};

export function TabNavigator() {
  return (
    <Tab.Navigator
      screenOptions={({ route }) => ({
        headerShown: false,
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.mutedText,
        tabBarLabelStyle: {
          fontSize: 11,
          fontWeight: '600',
        },
        // provide icon name to custom tab bar
        tabBarIconName: iconByRoute[route.name],
      })}
      tabBar={(props) => <GlassTabBar {...props} />}
    >
      <Tab.Screen name="Dashboard" component={DashboardScreen} />
      <Tab.Screen name="Routine" component={RoutineScreen} />
      <Tab.Screen name="Gym" component={GymScreen} />
      
      <Tab.Screen name="Wellness" component={WellnessScreen} />
      <Tab.Screen name="Profile" component={ProfileScreen} />
    </Tab.Navigator>
  );
}
