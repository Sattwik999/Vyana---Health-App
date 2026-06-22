// // File: src/services/pedometer.ts
// import { Pedometer } from 'expo-sensors';

// export async function getNativeDeviceSteps(): Promise<number> {
//   const isAvailable = await Pedometer.isAvailableAsync();
  
//   if (!isAvailable) {
//     console.warn("Hardware step sensor is not available on this device.");
//     return 0;
//   }

//   // Request Android permissions (ACTIVITY_RECOGNITION)
//   const permission = await Pedometer.requestPermissionsAsync();
//   if (!permission.granted) {
//     console.warn("Permission to access step counter denied.");
//     return 0;
//   }

//   const end = new Date();
//   const start = new Date();
//   start.setHours(0, 0, 0, 0); // Start of today

//   try {
//     const result = await Pedometer.getStepCountAsync(start, end);
//     return result.steps;
//   } catch (error) {
//     console.error("Error reading native step sensor:", error);
//     return 0;
//   }
// }

import { Platform, PermissionsAndroid } from 'react-native';
import { Pedometer } from 'expo-sensors';

/**
 * Explicitly requests physical activity tracking permissions on Android.
 * Fixes the issue where expo-sensors sometimes fails to trigger the prompt on real devices.
 */
async function requestAndroidPermission(): Promise<boolean> {
  if (Platform.OS !== 'android') return true;

  try {
    // Check if permission is already granted
    const hasPermission = await PermissionsAndroid.check(
      PermissionsAndroid.PERMISSIONS.ACTIVITY_RECOGNITION
    );

    if (hasPermission) return true;

    // Trigger the native Android permission dialog
    const result = await PermissionsAndroid.request(
      PermissionsAndroid.PERMISSIONS.ACTIVITY_RECOGNITION,
      {
        title: 'Physical Activity Permission',
        message: 'RoutineOS needs access to your physical activity to track your steps accurately.',
        buttonNeutral: 'Ask Me Later',
        buttonNegative: 'Cancel',
        buttonPositive: 'OK',
      }
    );

    return result === PermissionsAndroid.RESULTS.GRANTED;
  } catch (error) {
    console.error('Failed to request native Android activity permission:', error);
    return false;
  }
}

/**
 * Fetches the total steps taken by the user from the start of the current day to now.
 */
export async function getNativeDeviceSteps(): Promise<number> {
  try {
    // 1. Check hardware sensor availability
    const isAvailable = await Pedometer.isAvailableAsync();
    if (!isAvailable) {
      console.warn('Hardware step sensor is not available on this device or emulator.');
      return 0;
    }

    // 2. Handle permissions contextually by platform
    if (Platform.OS === 'android') {
      const granted = await requestAndroidPermission();
      if (!granted) {
        console.warn('Android ACTIVITY_RECOGNITION permission denied.');
        return 0;
      }
    } else {
      // iOS fallback using standard expo-sensors permission flow
      const permission = await Pedometer.requestPermissionsAsync();
      if (!permission.granted) {
        console.warn('iOS motion permission denied.');
        return 0;
      }
    }

    // 3. Define time boundaries for "Today" (00:00:00 to now)
    const end = new Date();
    const start = new Date();
    start.setHours(0, 0, 0, 0);

    // 4. Query the native subsystem
    const result = await Pedometer.getStepCountAsync(start, end);
    return result?.steps ?? 0;
  } catch (error) {
    console.error('Error querying native step sensor data:', error);
    return 0;
  }
}