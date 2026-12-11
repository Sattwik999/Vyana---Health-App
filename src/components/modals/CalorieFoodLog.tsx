import { useEffect, useRef, useState } from 'react';
import { StyleSheet, TextInput, View } from 'react-native';
import { Button, Text } from 'react-native-paper';
import { colors, spacing } from '../../constants/theme';
import { getLastBreakfast, insertMealLog, saveRepeatedBreakfast, type MealLogEntry, type MealType } from '../../services/offlineDatabase';
import { breakfastPortion, resizeBreakfast } from '../../services/nutrition/breakfast';
import { findFood, nutrientsFor } from '../../services/nutrition/foodLookup';
import { toLocalDateKey } from '../../utils/date';

const mealTypes: MealType[] = ['breakfast', 'lunch', 'snack', 'dinner'];

export function CalorieFoodLog({ meals, date, onSaved, onChat }: {
  meals: MealLogEntry[];
  date: string;
  onSaved: () => Promise<void>;
  onChat?: () => void;
}) {
  const [last, setLast] = useState<MealLogEntry[]>([]);
  const [mode, setMode] = useState<'list' | 'repeat' | 'new'>('list');
  const [amounts, setAmounts] = useState<string[]>([]);
  const [name, setName] = useState('');
  const [grams, setGrams] = useState('');
  const [meal, setMeal] = useState<MealType>('breakfast');
  const [message, setMessage] = useState('');
  const [saving, setSaving] = useState(false);
  const lock = useRef(false);
  useEffect(() => {
    let active = true;
    getLastBreakfast(date).then(rows => { if (active) setLast(rows); })
      .catch(() => { if (active) setMessage('Could not load your previous breakfast.'); });
    return () => { active = false; };
  }, [date]);

  const recorded = meals.filter(m => m.calories != null);
  const eaten = Math.round(recorded.reduce((sum, m) => sum + (m.calories ?? 0), 0));
  const canRepeat = last.length > 0 && !meals.some(m => m.meal_type === 'breakfast');
  const match = mode === 'new' && name.trim() ? findFood(name.trim()) : null;
  const validPortions = amounts.every(a => /^(?:\d+|\d*\.\d)$/.test(a) && Number(a) > 0 && Number(a) <= 5000);
  const validWeight = Number(grams) >= 1 && Number(grams) <= 3000;

  async function save() {
    if (lock.current) return;
    lock.current = true;
    setSaving(true);
    setMessage('');
    try {
      if (date !== toLocalDateKey()) throw new Error('Reopen Calories for the current day.');
      if (mode === 'repeat' && validPortions) {
        await saveRepeatedBreakfast(last.map((item, i) => resizeBreakfast(item, Number(amounts[i]))), date);
      } else if (mode === 'new' && match && validWeight) {
        const weight = Number(grams);
        const n = nutrientsFor(match, weight);
        await insertMealLog(`${match.name} (${weight} g)`, n.protein, date, {
          grams: weight, calories: n.kcal, carbsGrams: n.carbs, fatGrams: n.fat, fibreGrams: n.fibre, mealType: meal, source: 'table',
        });
      } else return;
      setMode('list');
      await onSaved();
      setMessage('Meal logged.');
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Could not save your meal.');
    } finally {
      lock.current = false;
      setSaving(false);
    }
  }

  return <View style={styles.panel}>
    <Text variant="titleMedium">Calories eaten</Text>
    <Text>{recorded.length ? `${eaten.toLocaleString()} kcal from logged food` : 'No food calories logged today'}</Text>
    {meals.map(item => <View key={item.id} style={styles.row}>
      <Text style={styles.name}>{item.meal_name}</Text>
      <Text>{item.calories == null ? 'Kcal unknown' : `${item.calories} kcal`}</Text>
    </View>)}
    {mode === 'list' ? <>
      <Button mode="contained" onPress={() => {
        setMessage('');
        if (onChat) onChat();
        else { setName(''); setGrams(''); setMode('new'); }
      }}>Log food</Button>
      {canRepeat && <Button mode="outlined" onPress={() => {
        setAmounts(last.map(item => String(breakfastPortion(item).amount)));
        setMessage('');
        setMode('repeat');
      }}>Repeat last breakfast</Button>}
    </> : <>
      {mode === 'repeat' ? <>
        <Text variant="titleSmall">Breakfast from {last[0].date}</Text>
        {last.map((entry, i) => {
          const portion = breakfastPortion(entry);
          return <View key={entry.id} style={styles.row}>
            <Text style={styles.name}>{portion.name}</Text>
            <TextInput accessibilityLabel={`Portion for ${portion.name}`} style={styles.input} keyboardType="decimal-pad"
              selectTextOnFocus value={amounts[i]} editable={!saving}
              onChangeText={value => setAmounts(old => old.map((a, index) => index === i ? value : a))} />
            <Text>{portion.unit}</Text>
          </View>;
        })}
      </> : <>
        <View style={styles.types}>{mealTypes.map(type => <Button key={type} compact
          mode={meal === type ? 'contained' : 'text'} onPress={() => setMeal(type)}>{type}</Button>)}</View>
        <TextInput accessibilityLabel="Food name" placeholder="Food name" placeholderTextColor={colors.mutedText}
          style={styles.input} value={name} onChangeText={setName} />
        {name.trim() ? <Text>{match?.name ?? 'No matching food in the offline list.'}</Text> : null}
        <TextInput accessibilityLabel="Weight in grams" placeholder="Weight in grams" placeholderTextColor={colors.mutedText}
          style={styles.input} value={grams} keyboardType="decimal-pad" onChangeText={setGrams} />
      </>}
      <Button mode="contained" loading={saving} disabled={saving || (mode === 'repeat' ? !validPortions : !match || !validWeight)}
        onPress={save}>{mode === 'repeat' ? 'Confirm breakfast' : 'Save food'}</Button>
      <Button disabled={saving} onPress={() => { setMode('list'); setMessage(''); }}>Cancel</Button>
    </>}
    {message ? <Text accessibilityLiveRegion="polite">{message}</Text> : null}
  </View>;
}

const styles = StyleSheet.create({
  panel: { backgroundColor: colors.card, borderRadius: 16, padding: spacing.md, gap: spacing.sm },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  types: { flexDirection: 'row', flexWrap: 'wrap' },
  name: { flex: 1, color: colors.text },
  input: { minWidth: 54, minHeight: 44, paddingHorizontal: spacing.sm, borderWidth: 1, borderColor: colors.mutedText, borderRadius: 8, color: colors.text },
});
