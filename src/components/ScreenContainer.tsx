import type { ReactNode } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

import { colors, spacing } from '../constants/theme';

type ScreenContainerProps = {
  children: ReactNode;
  scrollable?: boolean;
  /** When true, content extends behind the status bar (no SafeAreaView top inset). */
  edgeToEdge?: boolean;
};

const TAB_BAR_HEIGHT = 80; // Approximate height of GlassTabBar + bottom spacing

export function ScreenContainer({ children, scrollable = true, edgeToEdge = false }: ScreenContainerProps) {
  const insets = useSafeAreaInsets();

  if (scrollable) {
    if (edgeToEdge) {
      return (
        <View style={styles.safeArea}>
          <ScrollView
            contentContainerStyle={[
              styles.scrollContent,
              { paddingBottom: TAB_BAR_HEIGHT + insets.bottom },
            ]}
            showsVerticalScrollIndicator={false}
          >
            {children}
          </ScrollView>
        </View>
      );
    }

    return (
      <SafeAreaView style={styles.safeArea}>
        <ScrollView
          contentContainerStyle={[
            styles.scrollContent,
            { paddingBottom: TAB_BAR_HEIGHT + insets.bottom },
          ]}
          showsVerticalScrollIndicator={false}
        >
          {children}
        </ScrollView>
      </SafeAreaView>
    );
  }

  if (edgeToEdge) {
    return <View style={styles.safeArea}>{children}</View>;
  }

  return <SafeAreaView style={styles.safeArea}>{children}</SafeAreaView>;
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: colors.background,
  },
  scrollContent: {
    padding: spacing.lg,
    gap: spacing.lg,
  },
});
