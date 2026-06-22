// import { useMemo, useState } from 'react';
// import { Alert, Pressable, StyleSheet, View } from 'react-native';
// import { Text, TextInput } from 'react-native-paper';

// import { ScreenContainer } from '../components/ScreenContainer';
// import { colors, radius, spacing } from '../constants/theme';
// import { saveUserProfile } from '../services/offlineDatabase';

// type InitialSetupScreenProps = {
//   onComplete: () => void;
// };

// export function InitialSetupScreen({ onComplete }: InitialSetupScreenProps) {
//   const [name, setName] = useState('');
//   const [age, setAge] = useState('');
//   const [height, setHeight] = useState('');
//   const [weight, setWeight] = useState('');
//   const [saving, setSaving] = useState(false);

//   const canSave = useMemo(() => {
//     return name.trim().length > 0 && Number(age) > 0 && Number(height) > 0 && Number(weight) > 0;
//   }, [age, height, name, weight]);

//   const handleContinue = async () => {
//     if (!canSave || saving) {
//       Alert.alert('Missing details', 'Please complete your name, age, height, and weight.');
//       return;
//     }

//     setSaving(true);

//     try {
//       await saveUserProfile({
//         name: name.trim(),
//         age: Number(age),
//         height: Number(height),
//         weight: Number(weight),
//         isProfileComplete: true,
//       });

//       onComplete();
//     } catch {
//       Alert.alert('Save failed', 'Unable to store your profile locally. Please try again.');
//     } finally {
//       setSaving(false);
//     }
//   };

//   return (
//     <ScreenContainer>
//       <View style={styles.container}>
//         <View style={styles.heroCard}>
//           <Text variant="labelLarge" style={styles.kicker}>
//             Offline setup
//           </Text>
//           <Text variant="headlineMedium" style={styles.title}>
//             Create your local profile
//           </Text>
//           <Text variant="bodyMedium" style={styles.subtitle}>
//             This setup is stored on-device so your AI chat can personalize guidance even when offline.
//           </Text>
//         </View>

//         <View style={styles.formCard}>
//           <TextInput
//             mode="outlined"
//             label="Name"
//             value={name}
//             onChangeText={setName}
//             style={styles.input}
//             outlineStyle={styles.inputOutline}
//             textColor={colors.text}
//             placeholderTextColor={colors.mutedText}
//           />
//           <TextInput
//             mode="outlined"
//             label="Age"
//             value={age}
//             onChangeText={(value) => setAge(value.replace(/[^0-9]/g, ''))}
//             keyboardType="number-pad"
//             style={styles.input}
//             outlineStyle={styles.inputOutline}
//             textColor={colors.text}
//             placeholderTextColor={colors.mutedText}
//           />
//           <TextInput
//             mode="outlined"
//             label="Height (cm)"
//             value={height}
//             onChangeText={(value) => setHeight(value.replace(/[^0-9.]/g, ''))}
//             keyboardType="decimal-pad"
//             style={styles.input}
//             outlineStyle={styles.inputOutline}
//             textColor={colors.text}
//             placeholderTextColor={colors.mutedText}
//           />
//           <TextInput
//             mode="outlined"
//             label="Weight (kg)"
//             value={weight}
//             onChangeText={(value) => setWeight(value.replace(/[^0-9.]/g, ''))}
//             keyboardType="decimal-pad"
//             style={styles.input}
//             outlineStyle={styles.inputOutline}
//             textColor={colors.text}
//             placeholderTextColor={colors.mutedText}
//           />

//           <Pressable style={({ pressed }) => [styles.button, pressed && styles.buttonPressed, saving && styles.buttonDisabled]} onPress={handleContinue}>
//             <Text variant="titleMedium" style={styles.buttonText}>
//               {saving ? 'Saving...' : 'Continue'}
//             </Text>
//           </Pressable>
//         </View>
//       </View>
//     </ScreenContainer>
//   );
// }

// const styles = StyleSheet.create({
//   container: {
//     gap: spacing.lg,
//   },
//   heroCard: {
//     gap: spacing.sm,
//     padding: spacing.lg,
//     borderRadius: radius.xl,
//     backgroundColor: 'rgba(59,130,246,0.12)',
//     borderWidth: 1,
//     borderColor: 'rgba(59,130,246,0.22)',
//   },
//   kicker: {
//     color: colors.secondary,
//     textTransform: 'uppercase',
//     letterSpacing: 1,
//     fontFamily: 'Poppins_600SemiBold',
//   },
//   title: {
//     color: colors.text,
//     fontFamily: 'Poppins_700Bold',
//   },
//   subtitle: {
//     color: colors.mutedText,
//     fontFamily: 'Poppins_400Regular',
//   },
//   formCard: {
//     gap: spacing.md,
//     padding: spacing.lg,
//     borderRadius: radius.xl,
//     backgroundColor: colors.card,
//     borderWidth: 1,
//     borderColor: colors.border,
//   },
//   input: {
//     backgroundColor: 'rgba(255,255,255,0.04)',
//   },
//   inputOutline: {
//     borderRadius: radius.lg,
//     borderWidth: 1,
//     borderColor: colors.border,
//   },
//   button: {
//     marginTop: spacing.xs,
//     minHeight: 48,
//     borderRadius: radius.lg,
//     alignItems: 'center',
//     justifyContent: 'center',
//     backgroundColor: colors.primary,
//   },
//   buttonPressed: {
//     opacity: 0.86,
//   },
//   buttonDisabled: {
//     opacity: 0.7,
//   },
//   buttonText: {
//     color: colors.background,
//     fontFamily: 'Poppins_600SemiBold',
//   },
// });

import { useMemo, useState } from 'react';
import { Alert, Pressable, StyleSheet, View, ScrollView } from 'react-native';
import { Text, TextInput } from 'react-native-paper';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ScreenContainer } from '../components/ScreenContainer';
import { colors, radius, spacing } from '../constants/theme';
import { saveUserProfile } from '../services/offlineDatabase';

type InitialSetupScreenProps = {
  onComplete: () => void;
};

export function InitialSetupScreen({ onComplete }: InitialSetupScreenProps) {
  const insets = useSafeAreaInsets();
  
  const [name, setName] = useState('');
  const [age, setAge] = useState('');
  const [height, setHeight] = useState('');
  const [weight, setWeight] = useState('');
  const [saving, setSaving] = useState(false);

  const canSave = useMemo(() => {
    return name.trim().length > 0 && Number(age) > 0 && Number(height) > 0 && Number(weight) > 0;
  }, [age, height, name, weight]);

  const handleContinue = async () => {
    if (!canSave || saving) {
      Alert.alert('Missing details', 'Please complete your name, age, height, and weight.');
      return;
    }

    setSaving(true);

    try {
      await saveUserProfile({
        name: name.trim(),
        age: Number(age),
        height: Number(height),
        weight: Number(weight),
        // --- ADDED DEFAULTS TO PREVENT SQL CRASH ---
        gender: 'male', 
        unitSystem: 'metric',
        activityLevel: 'moderate',
        goal: 'muscle',
        imageUri: null,
        // -----------------------------------------
        isProfileComplete: true,
      });

      onComplete();
    } catch (error) {
      console.error("Save Error:", error);
      Alert.alert('Save failed', 'Unable to store your profile locally. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <ScreenContainer>
      <ScrollView 
        style={{ flex: 1 }}
        contentContainerStyle={[
            styles.scrollContainer,
            { paddingBottom: insets.bottom + spacing.xl }
        ]}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.heroCard}>
          <Text variant="labelLarge" style={styles.kicker}>
            Offline setup
          </Text>
          <Text variant="headlineMedium" style={styles.title}>
            Create your local profile
          </Text>
          <Text variant="bodyMedium" style={styles.subtitle}>
            This setup is stored on-device so your AI chat can personalize guidance even when offline.
          </Text>
        </View>

        <View style={styles.formCard}>
          <TextInput
            mode="outlined"
            label="Name"
            value={name}
            onChangeText={setName}
            style={styles.input}
            outlineStyle={styles.inputOutline}
            textColor={colors.text}
            placeholderTextColor={colors.mutedText}
            returnKeyType="next"
          />
          <TextInput
            mode="outlined"
            label="Age"
            value={age}
            onChangeText={(value) => setAge(value.replace(/[^0-9]/g, ''))}
            keyboardType="number-pad"
            style={styles.input}
            outlineStyle={styles.inputOutline}
            textColor={colors.text}
            placeholderTextColor={colors.mutedText}
            right={<TextInput.Affix text="years" />}
          />
          <TextInput
            mode="outlined"
            label="Height (cm)"
            value={height}
            onChangeText={(value) => setHeight(value.replace(/[^0-9.]/g, ''))}
            keyboardType="decimal-pad"
            style={styles.input}
            outlineStyle={styles.inputOutline}
            textColor={colors.text}
            placeholderTextColor={colors.mutedText}
            right={<TextInput.Affix text="cm" />}
          />
          <TextInput
            mode="outlined"
            label="Weight (kg)"
            value={weight}
            onChangeText={(value) => setWeight(value.replace(/[^0-9.]/g, ''))}
            keyboardType="decimal-pad"
            style={styles.input}
            outlineStyle={styles.inputOutline}
            textColor={colors.text}
            placeholderTextColor={colors.mutedText}
            right={<TextInput.Affix text="kg" />}
          />

          <Pressable 
            style={({ pressed }) => [
                styles.button, 
                pressed && styles.buttonPressed, 
                (!canSave || saving) && styles.buttonDisabled
            ]} 
            onPress={handleContinue}
            disabled={!canSave || saving}
          >
            <Text variant="titleMedium" style={styles.buttonText}>
              {saving ? 'Saving...' : 'Continue'}
            </Text>
          </Pressable>
        </View>
      </ScrollView>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  scrollContainer: {
    gap: spacing.lg,
    paddingTop: spacing.md,
  },
  heroCard: {
    gap: spacing.sm,
    padding: spacing.lg,
    borderRadius: radius.xl,
    backgroundColor: 'rgba(59,130,246,0.12)',
    borderWidth: 1,
    borderColor: 'rgba(59,130,246,0.22)',
  },
  kicker: {
    color: colors.secondary,
    textTransform: 'uppercase',
    letterSpacing: 1,
    fontFamily: 'Poppins_600SemiBold',
  },
  title: {
    color: colors.text,
    fontFamily: 'Poppins_700Bold',
  },
  subtitle: {
    color: colors.mutedText,
    fontFamily: 'Poppins_400Regular',
  },
  formCard: {
    gap: spacing.md,
    padding: spacing.lg,
    borderRadius: radius.xl,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
  },
  input: {
    backgroundColor: 'rgba(255,255,255,0.04)',
  },
  inputOutline: {
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
  },
  button: {
    marginTop: spacing.xs,
    minHeight: 52,
    borderRadius: radius.lg,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.primary,
  },
  buttonPressed: {
    opacity: 0.86,
  },
  buttonDisabled: {
    opacity: 0.4,
  },
  buttonText: {
    color: colors.background,
    fontFamily: 'Poppins_600SemiBold',
  },
});