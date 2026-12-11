import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet, Platform } from 'react-native';
import { BlurView } from 'expo-blur';
import { LinearGradient } from 'expo-linear-gradient';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import type { BottomTabBarProps } from '@react-navigation/bottom-tabs';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';

import { colors, spacing } from '../constants/theme';

export default function GlassTabBar({ state, descriptors, navigation }: BottomTabBarProps) {
  const insets = useSafeAreaInsets();
  const nav = useNavigation<any>();
  const activeRoute = state.routes[state.index];
  const activeOptions = descriptors[activeRoute.key].options as any;
  const tabBarStyle = activeOptions.tabBarStyle;

  if (tabBarStyle && typeof tabBarStyle === 'object' && (tabBarStyle as any).display === 'none') {
    return null;
  }

  const midIndex = Math.floor(state.routes.length / 2);

  return (
    <View pointerEvents="box-none" style={[styles.container, { paddingBottom: insets.bottom ? insets.bottom : 16 }]}>
      <LinearGradient
        colors={['transparent', 'rgba(0,0,0,0.6)', 'rgba(0, 0, 0, 0.85)']}
        style={styles.fadeGradient}
        pointerEvents="none"
      />
      <BlurView intensity={60} tint="dark" style={styles.blurContainer}>
        <View style={styles.inner}>
          {state.routes.map((route, index) => {
            const { options } = descriptors[route.key] as any;
            const label =
              options.tabBarLabel !== undefined
                ? options.tabBarLabel
                : options.title !== undefined
                ? options.title
                : route.name;

            const isFocused = state.index === index;

            const onPress = () => {
              const event = navigation.emit({
                type: 'tabPress',
                target: route.key,
                canPreventDefault: true,
              });

              if (!isFocused && !event.defaultPrevented) {
                navigation.navigate(route.name);
              }
            };

            const iconName = (options as any).tabBarIconName ?? 'circle';

            const centerButton = index === midIndex ? (
              <TouchableOpacity
                key="vyana-center"
                style={styles.tabButton}
                onPress={() => nav.navigate('AIChat')}
                activeOpacity={0.3}
                accessibilityRole="button"
                accessibilityLabel="Vyana AI chat"
              >
                <MaterialCommunityIcons name="creation-outline" size={20} color={colors.mutedText} />
                <Text style={[styles.label, { color: colors.mutedText }]} numberOfLines={1}>Vyana AI</Text>
              </TouchableOpacity>
            ) : null;

            return (
              <React.Fragment key={route.key}>
                {centerButton}
                <TouchableOpacity
                  accessibilityRole="button"
                  accessibilityState={isFocused ? { selected: true } : {}}
                  accessibilityLabel={options.tabBarAccessibilityLabel ?? `${String(label)} tab`}
                  testID={options.tabBarTestID}
                  onPress={onPress}
                  style={[styles.tabButton, isFocused && styles.activeTabButton]}
                  activeOpacity={0.8}
                >
                  <MaterialCommunityIcons
                    name={iconName}
                    size={20}
                    color={isFocused ? colors.primary : colors.mutedText}
                  />
                  <Text numberOfLines={1} style={[styles.label, { color: isFocused ? colors.primary : colors.mutedText }]}>{String(label)}</Text>
                </TouchableOpacity>
              </React.Fragment>
            );
          })}
        </View>
      </BlurView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    alignItems: 'center',
    zIndex: 30,
  },
  fadeGradient: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    height: 120,
  },
  blurContainer: {
    width: '92%',
    borderRadius: 40,
    overflow: Platform.OS === 'android' ? 'hidden' : 'visible',
    backgroundColor: 'rgba(0, 0, 0, 0.66)'
  },
  inner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-evenly',
    paddingVertical: 6,
    paddingHorizontal: spacing.sm,
    borderRadius: 30,
    backgroundColor: 'transparent',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.06)'
  },
  tabButton: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 4,
    paddingVertical: 6,
    borderRadius: 20,
  },
  activeTabButton: {
    backgroundColor: 'rgba(50, 87, 96, 0.06)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.06)',
  },
  label: {
    fontFamily: 'Poppins_600SemiBold',
    fontSize: 10,
    marginTop: 2,
  },
  centerButton: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  centerButtonInner: {
    alignItems: 'center',
    justifyContent: 'center',
  },
});
