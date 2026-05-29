import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { NavigationContainer } from '@react-navigation/native';

import { navigationTheme } from '../constants/theme';
import { AIChatScreen } from '../screens/AIChatScreen';
import { TabNavigator } from './TabNavigator';
import type { RootStackParamList } from './types';

const Stack = createNativeStackNavigator<RootStackParamList>();

export function AppNavigator() {
  return (
    <NavigationContainer theme={navigationTheme}>
      {/* Root stack keeps FitBuddy chat above the tab navigator. */}
      <Stack.Navigator screenOptions={{ headerShown: false }}>
        <Stack.Screen name="HomeTabs" component={TabNavigator} />
        <Stack.Screen
          name="AIChat"
          component={AIChatScreen}
          options={{
            contentStyle: {
              backgroundColor: navigationTheme.colors.background,
            },
          }}
        />
      </Stack.Navigator>
    </NavigationContainer>
  );
}
