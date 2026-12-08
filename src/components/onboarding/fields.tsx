import { forwardRef, useState } from 'react';
import { Pressable, StyleSheet, TextInput, View, type TextInputProps } from 'react-native';
import { Text } from 'react-native-paper';
import { MaterialCommunityIcons } from '@expo/vector-icons';

import { colors } from '../../constants/theme';
import type { IconName, Option } from '../../constants/profileOptions';

// ─── Section label ────────────────────────────────────────────────────────────

export function FieldLabel({ label, required, hint }: { label: string; required?: boolean; hint?: string }) {
  return (
    <View style={styles.labelRow}>
      <Text style={styles.label}>
        {label}
        {required ? <Text style={styles.required}> *</Text> : null}
      </Text>
      {hint ? <Text style={styles.labelHint}>{hint}</Text> : null}
    </View>
  );
}

// ─── Text field with icon (the reference's form style) ───────────────────────

type FormFieldProps = TextInputProps & {
  label: string;
  icon: IconName;
  required?: boolean;
  suffix?: string;
  error?: string;
};

export const FormField = forwardRef<TextInput, FormFieldProps>(function FormField(
  { label, icon, required, suffix, error, style, onFocus, onBlur, multiline, ...inputProps },
  ref,
) {
  const [focused, setFocused] = useState(false);

  return (
    <View style={styles.field}>
      <FieldLabel label={label} required={required} />
      <View
        style={[
          styles.inputBox,
          multiline && styles.inputBoxMultiline,
          focused && styles.inputBoxFocused,
          error ? styles.inputBoxError : null,
        ]}
      >
        <MaterialCommunityIcons
          name={icon}
          size={20}
          color={focused ? colors.primary : colors.mutedText}
          style={multiline ? styles.multilineIcon : undefined}
        />
        <TextInput
          ref={ref}
          style={[styles.input, multiline && styles.inputMultiline, style]}
          placeholderTextColor={colors.mutedText}
          multiline={multiline}
          onFocus={(e) => {
            setFocused(true);
            onFocus?.(e);
          }}
          onBlur={(e) => {
            setFocused(false);
            onBlur?.(e);
          }}
          accessibilityLabel={label}
          {...inputProps}
        />
        {suffix ? <Text style={styles.suffix}>{suffix}</Text> : null}
      </View>
      {error ? <Text style={styles.error}>{error}</Text> : null}
    </View>
  );
});

// ─── Chips (single or multiple choice) ───────────────────────────────────────

type ChoiceChipsProps = {
  options: Option[];
  selected: string[];
  multi?: boolean;
  onChange: (ids: string[]) => void;
};

export function ChoiceChips({ options, selected, multi, onChange }: ChoiceChipsProps) {
  function toggle(id: string) {
    if (multi) {
      onChange(selected.includes(id) ? selected.filter((s) => s !== id) : [...selected, id]);
    } else {
      onChange(selected[0] === id ? [] : [id]);
    }
  }

  return (
    <View style={styles.chipRow}>
      {options.map((option) => {
        const active = selected.includes(option.id);
        return (
          <Pressable
            key={option.id}
            onPress={() => toggle(option.id)}
            style={[styles.chip, active && styles.chipActive]}
            accessibilityRole={multi ? 'checkbox' : 'radio'}
            accessibilityState={multi ? { checked: active } : { selected: active }}
            accessibilityLabel={option.label}
          >
            {option.icon ? (
              <MaterialCommunityIcons name={option.icon} size={16} color={active ? colors.primary : colors.mutedText} />
            ) : null}
            <Text style={[styles.chipText, active && styles.chipTextActive]}>{option.label}</Text>
            {multi && active ? <MaterialCommunityIcons name="check" size={14} color={colors.primary} /> : null}
          </Pressable>
        );
      })}
    </View>
  );
}

// ─── Big cards in a 2-column grid (the reference's "What's your goal?") ──────

export function ChoiceCardGrid({
  options,
  selected,
  onSelect,
}: {
  options: Option[];
  selected: string | null;
  onSelect: (id: string) => void;
}) {
  return (
    <View style={styles.grid}>
      {options.map((option) => {
        const active = selected === option.id;
        const tint = option.color ?? colors.primary;
        return (
          <Pressable
            key={option.id}
            onPress={() => onSelect(option.id)}
            style={[styles.card, active && { borderColor: tint, backgroundColor: `${tint}14` }]}
            accessibilityRole="radio"
            accessibilityState={{ selected: active }}
            accessibilityLabel={`${option.label}. ${option.desc ?? ''}`}
          >
            {active ? (
              <View style={[styles.cardCheck, { backgroundColor: tint }]}>
                <MaterialCommunityIcons name="check" size={13} color="#FFFFFF" />
              </View>
            ) : null}
            <View style={[styles.cardIcon, { backgroundColor: `${tint}24` }]}>
              {option.icon ? <MaterialCommunityIcons name={option.icon} size={28} color={tint} /> : null}
            </View>
            <Text style={styles.cardTitle}>{option.label}</Text>
            {option.desc ? <Text style={styles.cardDesc}>{option.desc}</Text> : null}
          </Pressable>
        );
      })}
    </View>
  );
}

// ─── Full-width option rows (activity level, experience) ─────────────────────

export function OptionList({
  options,
  selected,
  onSelect,
}: {
  options: Option[];
  selected: string | null;
  onSelect: (id: string) => void;
}) {
  return (
    <View style={styles.optionList}>
      {options.map((option) => {
        const active = selected === option.id;
        return (
          <Pressable
            key={option.id}
            onPress={() => onSelect(option.id)}
            style={[styles.optionRow, active && styles.optionRowActive]}
            accessibilityRole="radio"
            accessibilityState={{ selected: active }}
            accessibilityLabel={`${option.label}. ${option.desc ?? ''}`}
          >
            <View style={[styles.optionIcon, active && styles.optionIconActive]}>
              {option.icon ? (
                <MaterialCommunityIcons name={option.icon} size={22} color={active ? colors.primary : colors.mutedText} />
              ) : null}
            </View>
            <View style={styles.optionText}>
              <Text style={styles.optionLabel}>{option.label}</Text>
              {option.desc ? <Text style={styles.optionDesc}>{option.desc}</Text> : null}
            </View>
            <View style={[styles.radio, active && styles.radioActive]}>
              {active ? <View style={styles.radioDot} /> : null}
            </View>
          </Pressable>
        );
      })}
    </View>
  );
}

// ─── Daily target card ───────────────────────────────────────────────────────

export function TargetField({
  icon,
  label,
  hint,
  value,
  unit,
  accent,
  onChangeText,
}: {
  icon: IconName;
  label: string;
  hint: string;
  value: string;
  unit: string;
  accent: string;
  onChangeText: (value: string) => void;
}) {
  return (
    <View style={styles.target}>
      <View style={[styles.targetIcon, { backgroundColor: `${accent}22` }]}>
        <MaterialCommunityIcons name={icon} size={22} color={accent} />
      </View>
      <View style={styles.targetText}>
        <Text style={styles.targetLabel}>{label}</Text>
        <Text style={styles.targetHint}>{hint}</Text>
      </View>
      <View style={styles.targetInputBox}>
        <TextInput
          value={value}
          onChangeText={onChangeText}
          keyboardType="decimal-pad"
          style={styles.targetInput}
          selectTextOnFocus
          accessibilityLabel={`${label} target`}
        />
        <Text style={styles.targetUnit}>{unit}</Text>
      </View>
    </View>
  );
}

// ─── Styles ──────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  labelRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  label: {
    color: colors.text,
    fontSize: 14,
    fontFamily: 'Poppins_600SemiBold',
  },
  required: {
    color: colors.danger,
  },
  labelHint: {
    color: colors.mutedText,
    fontSize: 12,
    fontFamily: 'Poppins_400Regular',
  },
  field: {
    gap: 0,
  },
  inputBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    minHeight: 54,
    paddingHorizontal: 14,
    borderRadius: 16,
    borderWidth: 1.5,
    borderColor: 'rgba(255,255,255,0.08)',
    backgroundColor: 'rgba(255,255,255,0.04)',
  },
  inputBoxMultiline: {
    alignItems: 'flex-start',
    paddingVertical: 12,
  },
  inputBoxFocused: {
    borderColor: colors.primary,
    backgroundColor: 'rgba(6,182,212,0.06)',
  },
  inputBoxError: {
    borderColor: colors.danger,
  },
  multilineIcon: {
    marginTop: 2,
  },
  input: {
    flex: 1,
    // Let the box shrink in narrow rows (Height/Weight side by side) instead of pushing the unit out.
    minWidth: 0,
    color: colors.text,
    fontSize: 15,
    fontFamily: 'Poppins_400Regular',
    paddingVertical: 12,
  },
  inputMultiline: {
    minHeight: 72,
    paddingVertical: 0,
    textAlignVertical: 'top',
  },
  suffix: {
    color: colors.mutedText,
    fontSize: 14,
    fontFamily: 'Poppins_400Regular',
  },
  error: {
    color: colors.danger,
    fontSize: 12,
    fontFamily: 'Poppins_400Regular',
    marginTop: 6,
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
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 999,
    borderWidth: 1.5,
    borderColor: 'rgba(255,255,255,0.08)',
    backgroundColor: 'rgba(255,255,255,0.04)',
  },
  chipActive: {
    borderColor: colors.primary,
    backgroundColor: 'rgba(6,182,212,0.12)',
  },
  chipText: {
    color: '#CBD5E1',
    fontSize: 13,
    fontFamily: 'Poppins_600SemiBold',
  },
  chipTextActive: {
    color: colors.primary,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    rowGap: 12,
  },
  card: {
    width: '48.5%',
    alignItems: 'center',
    paddingVertical: 20,
    paddingHorizontal: 12,
    borderRadius: 22,
    borderWidth: 1.5,
    borderColor: 'rgba(255,255,255,0.07)',
    backgroundColor: 'rgba(255,255,255,0.04)',
  },
  cardCheck: {
    position: 'absolute',
    top: 10,
    right: 10,
    width: 22,
    height: 22,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardIcon: {
    width: 58,
    height: 58,
    borderRadius: 29,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  cardTitle: {
    color: colors.text,
    fontSize: 15,
    fontFamily: 'Poppins_600SemiBold',
    textAlign: 'center',
  },
  cardDesc: {
    color: colors.mutedText,
    fontSize: 12,
    lineHeight: 17,
    fontFamily: 'Poppins_400Regular',
    textAlign: 'center',
    marginTop: 2,
  },
  optionList: {
    gap: 10,
  },
  optionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    padding: 14,
    borderRadius: 18,
    borderWidth: 1.5,
    borderColor: 'rgba(255,255,255,0.07)',
    backgroundColor: 'rgba(255,255,255,0.04)',
  },
  optionRowActive: {
    borderColor: colors.primary,
    backgroundColor: 'rgba(6,182,212,0.08)',
  },
  optionIcon: {
    width: 44,
    height: 44,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255,255,255,0.05)',
  },
  optionIconActive: {
    backgroundColor: 'rgba(6,182,212,0.14)',
  },
  optionText: {
    flex: 1,
  },
  optionLabel: {
    color: colors.text,
    fontSize: 15,
    fontFamily: 'Poppins_600SemiBold',
  },
  optionDesc: {
    color: colors.mutedText,
    fontSize: 12.5,
    fontFamily: 'Poppins_400Regular',
  },
  radio: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 2,
    borderColor: 'rgba(255,255,255,0.2)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  radioActive: {
    borderColor: colors.primary,
  },
  radioDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: colors.primary,
  },
  target: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 14,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.07)',
    backgroundColor: 'rgba(255,255,255,0.04)',
  },
  targetIcon: {
    width: 44,
    height: 44,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  targetText: {
    flex: 1,
    minWidth: 0,
  },
  targetLabel: {
    color: colors.text,
    fontSize: 15,
    fontFamily: 'Poppins_600SemiBold',
  },
  targetHint: {
    color: colors.mutedText,
    fontSize: 12,
    fontFamily: 'Poppins_400Regular',
  },
  targetInputBox: {
    width: 124,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
    backgroundColor: 'rgba(0,0,0,0.25)',
  },
  targetInput: {
    flex: 1,
    minWidth: 0,
    color: colors.text,
    fontSize: 16,
    fontFamily: 'Poppins_600SemiBold',
    textAlign: 'right',
    paddingVertical: 8,
  },
  targetUnit: {
    color: colors.mutedText,
    fontSize: 12,
    fontFamily: 'Poppins_400Regular',
  },
});
