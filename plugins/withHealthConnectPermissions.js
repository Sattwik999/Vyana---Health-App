const { withMainActivity, withAndroidManifest } = require('expo/config-plugins');

/**
 * Config plugin that:
 * 1. Adds HealthConnectPermissionDelegate setup to MainActivity
 * 2. Adds health permissions to AndroidManifest.xml
 * 3. Adds intent filters for Health Connect permissions rationale
 * 4. Adds VIEW_PERMISSION_USAGE activity-alias (required on Android 14+)
 */
const withHealthConnectPermissions = (config) => {
  // Step 1: Modify MainActivity to set permission delegate
  config = withMainActivity(config, (config) => {
    let contents = config.modResults.contents;

    if (contents.includes('HealthConnectPermissionDelegate')) {
      return config;
    }

    contents = contents.replace(
      /import expo\.modules\.ReactActivityDelegateWrapper/,
      'import expo.modules.ReactActivityDelegateWrapper\nimport dev.matinzd.healthconnect.permissions.HealthConnectPermissionDelegate'
    );

    contents = contents.replace(
      /super\.onCreate\(null\)/,
      'super.onCreate(null)\n    // Required for react-native-health-connect permission handling\n    HealthConnectPermissionDelegate.setPermissionDelegate(this)'
    );

    config.modResults.contents = contents;
    return config;
  });

  // Step 2: Modify AndroidManifest.xml
  config = withAndroidManifest(config, (config) => {
    const androidManifest = config.modResults.manifest;

    // ── Add Health Connect permissions ──
    const healthPermissions = [
      'android.permission.health.READ_STEPS',
      'android.permission.health.READ_DISTANCE',
      'android.permission.health.READ_TOTAL_CALORIES_BURNED',
      // Finished workouts, when the user turns on "Save to Health Connect" in the Gym's settings.
      'android.permission.health.WRITE_EXERCISE',
      'android.permission.health.WRITE_ACTIVE_CALORIES_BURNED',
      'android.permission.ACTIVITY_RECOGNITION',
    ];

    if (!androidManifest['uses-permission']) {
      androidManifest['uses-permission'] = [];
    }

    for (const permission of healthPermissions) {
      const alreadyExists = androidManifest['uses-permission'].some(
        (p) => p.$?.['android:name'] === permission
      );
      if (!alreadyExists) {
        androidManifest['uses-permission'].push({
          $: { 'android:name': permission },
        });
      }
    }

    // ── Add queries for Health Connect package ──
    if (!androidManifest.queries) {
      androidManifest.queries = [];
    }
    if (androidManifest.queries.length === 0) {
      androidManifest.queries.push({});
    }

    const queriesBlock = androidManifest.queries[0];
    if (!queriesBlock.package) {
      queriesBlock.package = [];
    }

    const hasHCPackageQuery = queriesBlock.package.some(
      (p) => p.$?.['android:name'] === 'com.google.android.apps.healthdata'
    );
    if (!hasHCPackageQuery) {
      queriesBlock.package.push({
        $: { 'android:name': 'com.google.android.apps.healthdata' },
      });
    }

    // ── Find main application and activity ──
    const mainApplication = androidManifest.application?.[0];
    if (!mainApplication) return config;

    const mainActivity = mainApplication.activity?.find(
      (activity) =>
        activity['intent-filter']?.some(
          (filter) =>
            filter.category?.some(
              (cat) => cat.$?.['android:name'] === 'android.intent.category.LAUNCHER'
            )
        )
    );

    // ── Add ACTION_SHOW_PERMISSIONS_RATIONALE intent filter to main activity ──
    if (mainActivity) {
      if (!mainActivity['intent-filter']) {
        mainActivity['intent-filter'] = [];
      }

      const hasRationaleFilter = mainActivity['intent-filter'].some(
        (filter) =>
          filter.action?.some(
            (action) =>
              action.$?.['android:name'] === 'androidx.health.ACTION_SHOW_PERMISSIONS_RATIONALE'
          )
      );

      if (!hasRationaleFilter) {
        mainActivity['intent-filter'].push({
          action: [
            { $: { 'android:name': 'androidx.health.ACTION_SHOW_PERMISSIONS_RATIONALE' } },
          ],
        });
      }
    }

    // ── Add VIEW_PERMISSION_USAGE activity-alias (required on Android 14+) ──
    if (!mainApplication['activity-alias']) {
      mainApplication['activity-alias'] = [];
    }

    const hasAlias = mainApplication['activity-alias'].some(
      (alias) => alias.$?.['android:name'] === '.ViewPermissionUsageActivity'
    );

    if (!hasAlias) {
      mainApplication['activity-alias'].push({
        $: {
          'android:name': '.ViewPermissionUsageActivity',
          'android:exported': 'true',
          'android:targetActivity': '.MainActivity',
          'android:permission': 'android.permission.START_VIEW_PERMISSION_USAGE',
        },
        'intent-filter': [
          {
            action: [
              { $: { 'android:name': 'android.intent.action.VIEW_PERMISSION_USAGE' } },
            ],
            category: [
              { $: { 'android:name': 'android.intent.category.HEALTH_PERMISSIONS' } },
            ],
          },
        ],
      });
    }

    return config;
  });

  return config;
};

module.exports = withHealthConnectPermissions;
