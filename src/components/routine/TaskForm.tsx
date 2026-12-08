import { useState } from 'react';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';
import { Text } from 'react-native-paper';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import Animated, { FadeIn, FadeOut, LinearTransition } from 'react-native-reanimated';

import { colors } from '../../constants/theme';
import type { RepeatRule, RoutinePeriod } from '../../types/models';
import { PERIODS, REPEAT_OPTIONS, formatClockTime, parseTimeString } from './routineHelpers';

export type TaskFormValues = {
  title: string;
  notes: string;
  category: RoutinePeriod;
  /** Normalised to "7:30 AM", or empty. */
  time: string;
  repeat: RepeatRule | 'none';
  reminderEnabled: boolean;
  /** Used when there is no time: remind this many minutes from now. */
  reminderMinutes: number;
  /** True when the user changed the reminder settings in this form. */
  reminderDirty: boolean;
};

const REMINDER_OPTIONS = [
  { label: '5 min', minutes: 5 },
  { label: '15 min', minutes: 15 },
  { label: '30 min', minutes: 30 },
  { label: '1 hr', minutes: 60 },
  { label: '2 hr', minutes: 120 },
];

type Props = {
  mode: 'add' | 'edit';
  initialValues: TaskFormValues;
  /** "Remind me in N minutes" only makes sense for today. */
  allowRelativeReminder: boolean;
  onSave: (values: TaskFormValues) => void;
  onCancel: () => void;
  onDelete?: () => void;
};

export function TaskForm({ mode, initialValues, allowRelativeReminder, onSave, onCancel, onDelete }: Props) {
  const [values, setValues] = useState(initialValues);
  const [error, setError] = useState<string | null>(null);

  const parsedTime = parseTimeString(values.time);
  const timeValid = Boolean(parsedTime);

  function update(patch: Partial<TaskFormValues>) {
    setValues((current) => ({ ...current, ...patch }));
    setError(null);
  }

  function handleSave() {
    if (!values.title.trim()) {
      setError('Give the task a name.');
      return;
    }
    if (values.time.trim() && !parsedTime) {
      setError('Enter the time like 7:30 AM or 19:30.');
      return;
    }
    if (values.reminderEnabled && !parsedTime && values.repeat !== 'none') {
      setError('Add a time to be reminded on each repeat.');
      return;
    }
    if (values.reminderEnabled && !parsedTime && !allowRelativeReminder) {
      setError('Add a time to get a reminder on this day.');
      return;
    }

    onSave({
      ...values,
      title: values.title.trim(),
      notes: values.notes.trim(),
      time: parsedTime ? formatClockTime(parsedTime) : '',
    });
  }

  return (
    <Animated.View
      entering={FadeIn.duration(180)}
      exiting={FadeOut.duration(120)}
      layout={LinearTransition.duration(220)}
      style={styles.form}
    >
      <TextInput
        style={styles.input}
        value={values.title}
        onChangeText={(title) => update({ title })}
        placeholder="What do you need to do?"
        placeholderTextColor={colors.mutedText}
        returnKeyType="next"
        autoFocus={mode === 'add'}
      />
      <TextInput
        style={[styles.input, styles.notesInput]}
        value={values.notes}
        onChangeText={(notes) => update({ notes })}
        placeholder="Notes (optional)"
        placeholderTextColor={colors.mutedText}
        multiline
      />

      {/* Period */}
      <View style={styles.chipRow}>
        {PERIODS.map((period) => {
          const active = values.category === period.key;
          return (
            <Pressable
              key={period.key}
              style={[styles.chip, active && styles.chipActive]}
              onPress={() => update({ category: period.key })}
              accessibilityRole="radio"
              accessibilityState={{ selected: active }}
            >
              <MaterialCommunityIcons
                name={period.icon}
                size={14}
                color={active ? colors.primary : colors.mutedText}
              />
              <Text style={[styles.chipText, active && styles.chipTextActive]}>{period.label}</Text>
            </Pressable>
          );
        })}
      </View>

      {/* Time */}
      <View style={styles.timeInput}>
        <MaterialCommunityIcons name="clock-outline" size={16} color={colors.mutedText} />
        <TextInput
          style={styles.timeTextInput}
          value={values.time}
          onChangeText={(time) => update({ time })}
          placeholder="Time (e.g. 7:30 AM)"
          placeholderTextColor={colors.mutedText}
          autoCapitalize="characters"
        />
      </View>

      {/* Repeat */}
      <View style={styles.reminderSection}>
        <Text style={styles.fieldLabel}>Repeat</Text>
        <View style={styles.chipRow}>
          {REPEAT_OPTIONS.map((option) => {
            const active = values.repeat === option.id;
            return (
              <Pressable
                key={option.id}
                style={[styles.chip, styles.smallChip, active && styles.chipActive]}
                onPress={() => update({ repeat: option.id, reminderDirty: true })}
                accessibilityRole="radio"
                accessibilityState={{ selected: active }}
              >
                <Text style={[styles.chipText, active && styles.chipTextActive]}>{option.label}</Text>
              </Pressable>
            );
          })}
        </View>
      </View>

      {/* Reminder */}
      <View style={styles.reminderSection}>
        <Pressable
          style={[styles.chip, styles.reminderToggle, values.reminderEnabled && styles.reminderToggleActive]}
          onPress={() => update({ reminderEnabled: !values.reminderEnabled, reminderDirty: true })}
          accessibilityRole="switch"
          accessibilityState={{ checked: values.reminderEnabled }}
        >
          <MaterialCommunityIcons
            name={values.reminderEnabled ? 'bell-ring' : 'bell-outline'}
            size={15}
            color={values.reminderEnabled ? colors.warning : colors.mutedText}
          />
          <Text style={[styles.chipText, values.reminderEnabled && styles.reminderTextActive]}>
            {values.reminderEnabled && parsedTime ? `Remind me at ${formatClockTime(parsedTime)}` : 'Remind me'}
          </Text>
        </Pressable>

        {values.reminderEnabled && !timeValid ? (
          allowRelativeReminder && values.repeat === 'none' ? (
            <View style={styles.chipRow}>
              {REMINDER_OPTIONS.map((option) => {
                const active = values.reminderMinutes === option.minutes;
                return (
                  <Pressable
                    key={option.minutes}
                    style={[styles.chip, styles.smallChip, active && styles.reminderToggleActive]}
                    onPress={() => update({ reminderMinutes: option.minutes, reminderDirty: true })}
                    accessibilityRole="radio"
                    accessibilityState={{ selected: active }}
                  >
                    <Text style={[styles.chipText, active && styles.reminderTextActive]}>In {option.label}</Text>
                  </Pressable>
                );
              })}
            </View>
          ) : (
            <Text style={styles.hint}>Add a time to get a reminder on this day.</Text>
          )
        ) : null}
      </View>

      {error ? <Text style={styles.error}>{error}</Text> : null}

      {/* Actions */}
      <View style={styles.actions}>
        {onDelete ? (
          <Pressable onPress={onDelete} style={styles.deleteButton} hitSlop={6} accessibilityRole="button">
            <MaterialCommunityIcons name="trash-can-outline" size={16} color={colors.danger} />
            <Text style={styles.deleteText}>Delete</Text>
          </Pressable>
        ) : (
          <View />
        )}
        <View style={styles.actionsRight}>
          <Pressable onPress={onCancel} style={styles.cancelButton} accessibilityRole="button">
            <Text style={styles.cancelText}>Cancel</Text>
          </Pressable>
          <Pressable onPress={handleSave} style={styles.saveButton} accessibilityRole="button">
            <MaterialCommunityIcons name="check" size={16} color="#FFFFFF" />
            <Text style={styles.saveText}>{mode === 'add' ? 'Add' : 'Save'}</Text>
          </Pressable>
        </View>
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  form: {
    marginVertical: 8,
    padding: 14,
    borderRadius: 18,
    backgroundColor: 'rgba(255,255,255,0.03)',
    borderWidth: 1,
    borderColor: colors.border,
    gap: 12,
  },
  input: {
    backgroundColor: 'rgba(255,255,255,0.04)',
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    color: colors.text,
    fontSize: 14,
    fontFamily: 'Poppins_400Regular',
  },
  notesInput: {
    minHeight: 64,
    textAlignVertical: 'top',
  },
  chipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 20,
    backgroundColor: 'rgba(255,255,255,0.03)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.06)',
  },
  smallChip: {
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  chipActive: {
    backgroundColor: 'rgba(6,182,212,0.1)',
    borderColor: 'rgba(6,182,212,0.35)',
  },
  chipText: {
    color: colors.mutedText,
    fontSize: 12,
    fontFamily: 'Poppins_600SemiBold',
  },
  chipTextActive: {
    color: colors.primary,
  },
  timeInput: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: 'rgba(255,255,255,0.04)',
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 12,
    paddingHorizontal: 12,
  },
  timeTextInput: {
    flex: 1,
    color: colors.text,
    fontSize: 14,
    fontFamily: 'Poppins_400Regular',
    paddingVertical: 10,
  },
  reminderSection: {
    gap: 8,
  },
  fieldLabel: {
    color: colors.mutedText,
    fontSize: 12,
    fontFamily: 'Poppins_600SemiBold',
  },
  reminderToggle: {
    alignSelf: 'flex-start',
  },
  reminderToggleActive: {
    backgroundColor: 'rgba(245,158,11,0.1)',
    borderColor: 'rgba(245,158,11,0.3)',
  },
  reminderTextActive: {
    color: colors.warning,
  },
  hint: {
    color: colors.mutedText,
    fontSize: 12,
    fontFamily: 'Poppins_400Regular',
  },
  error: {
    color: colors.danger,
    fontSize: 12,
    fontFamily: 'Poppins_400Regular',
  },
  actions: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  actionsRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  deleteButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  deleteText: {
    color: colors.danger,
    fontSize: 13,
    fontFamily: 'Poppins_600SemiBold',
  },
  cancelButton: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 10,
  },
  cancelText: {
    color: colors.mutedText,
    fontSize: 13,
    fontFamily: 'Poppins_600SemiBold',
  },
  saveButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 10,
    backgroundColor: colors.primary,
  },
  saveText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontFamily: 'Poppins_700Bold',
  },
});
