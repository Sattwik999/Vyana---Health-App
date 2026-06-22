import { MaterialCommunityIcons } from '@expo/vector-icons';
import React, { useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';
import { Text } from 'react-native-paper';

import { colors, radius, spacing } from '../constants/theme';
import type { HealthConnectStatus } from '../services/healthConnect';

type Props = {
  status: HealthConnectStatus;
  connecting: boolean;
  onConnect: () => Promise<boolean>;
  onInstall: () => Promise<void>;
};

/**
 * A banner displayed on the dashboard when Health Connect is not connected.
 * Shows a connect button, or an install prompt depending on the status.
 */
export function HealthConnectBanner({ status, connecting, onConnect, onInstall }: Props) {
  const [error, setError] = useState<string | null>(null);

  const handleConnect = async () => {
    setError(null);
    const success = await onConnect();
    if (!success) {
      setError('Permission denied. Tap to try again.');
    }
  };

  // Health Connect not installed
  if (status === 'not_installed') {
    return (
      <Pressable
        style={[styles.banner, styles.installBanner]}
        onPress={onInstall}
        accessibilityRole="button"
        accessibilityLabel="Install Health Connect from Play Store"
      >
        <View style={styles.iconContainer}>
          <MaterialCommunityIcons name="heart-pulse" size={28} color="#FF6B6B" />
        </View>
        <View style={styles.textContainer}>
          <Text style={styles.title}>Health Connect Required</Text>
          <Text style={styles.subtitle}>
            Tap to install Health Connect from the Play Store to track your steps, calories, and distance.
          </Text>
        </View>
        <MaterialCommunityIcons name="open-in-new" size={20} color={colors.mutedText} />
      </Pressable>
    );
  }

  // Device not supported
  if (status === 'not_supported') {
    return (
      <View style={[styles.banner, styles.errorBanner]}>
        <View style={styles.iconContainer}>
          <MaterialCommunityIcons name="alert-circle-outline" size={28} color="#FFA726" />
        </View>
        <View style={styles.textContainer}>
          <Text style={styles.title}>Not Supported</Text>
          <Text style={styles.subtitle}>
            Health Connect is not available on this device. Step tracking requires Android 9+ with Health Connect.
          </Text>
        </View>
      </View>
    );
  }

  // Available but not connected — show connect button
  return (
    <Pressable
      style={[styles.banner, styles.connectBanner]}
      onPress={handleConnect}
      disabled={connecting}
      accessibilityRole="button"
      accessibilityLabel="Connect to Health Connect"
    >
      <View style={styles.iconContainer}>
        {connecting ? (
          <ActivityIndicator size="small" color="#4CAF50" />
        ) : (
          <MaterialCommunityIcons name="heart-pulse" size={28} color="#4CAF50" />
        )}
      </View>
      <View style={styles.textContainer}>
        <Text style={styles.title}>
          {connecting ? 'Connecting...' : 'Connect Health Connect'}
        </Text>
        <Text style={styles.subtitle}>
          {error ?? 'Tap to allow Vyana to read your steps, calories, and distance from Health Connect.'}
        </Text>
      </View>
      {!connecting && (
        <MaterialCommunityIcons name="chevron-right" size={24} color={colors.mutedText} />
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  banner: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: spacing.md,
    borderRadius: radius.lg,
    marginBottom: spacing.md,
  },
  connectBanner: {
    backgroundColor: 'rgba(76, 175, 80, 0.1)',
    borderWidth: 1,
    borderColor: 'rgba(76, 175, 80, 0.3)',
  },
  installBanner: {
    backgroundColor: 'rgba(255, 107, 107, 0.1)',
    borderWidth: 1,
    borderColor: 'rgba(255, 107, 107, 0.3)',
  },
  errorBanner: {
    backgroundColor: 'rgba(255, 167, 38, 0.1)',
    borderWidth: 1,
    borderColor: 'rgba(255, 167, 38, 0.3)',
  },
  iconContainer: {
    width: 40,
    height: 40,
    justifyContent: 'center',
    alignItems: 'center',
  },
  textContainer: {
    flex: 1,
    marginHorizontal: spacing.sm,
  },
  title: {
    color: colors.text,
    fontFamily: 'Poppins_600SemiBold',
    fontSize: 14,
  },
  subtitle: {
    color: colors.mutedText,
    fontFamily: 'Poppins_400Regular',
    fontSize: 12,
    marginTop: 2,
  },
});
