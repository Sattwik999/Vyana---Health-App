import { StyleSheet, View } from 'react-native';
import { Text } from 'react-native-paper';

import { ScreenContainer } from '../components/ScreenContainer';
import { colors } from '../constants/theme';

export function NutritionScreen() {
  return (
    <ScreenContainer>
      <View style={styles.centerContent}>
        <Text variant="headlineMedium" style={styles.message}>
          Somoy Paini .. Kaaj Baki Aste Aste asbe ei Features Gulou
        </Text>
      </View>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  centerContent: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 24,
  },
  message: {
    color: colors.text,
    textAlign: 'center',
    fontWeight: '700',
  },
});
