# Design Document: Metric Cards Redesign

## Architecture Overview

This feature replaces the generic `MetricDetailsModal` with four dedicated modal components and introduces a collapsible chart toggle on the Dashboard. Two new SQLite tables (`MealLog`, `SleepLog`) are added for manual data entry persistence. The architecture follows the existing pattern: UI components consume data from hooks (`useStepTracker`) and Zustand stores (`useUserStore`), while persistence flows through `offlineDatabase.ts`.

### High-Level Component Flow

```
DashboardScreen
├── ChartToggle (new) → conditionally renders StepHistoryChart
├── MetricCard (steps)  → opens StepsModal
├── MetricCard (calories) → opens CaloriesModal
├── MetricCard (protein)  → opens ProteinModal
├── MetricCard (sleep)    → opens SleepModal
├── StepsModal (new)
│   ├── ProgressRing (new shared)
│   ├── StepHistoryChart (existing)
│   └── GoalSetter (new shared)
├── CaloriesModal (new)
│   ├── ProgressRing
│   └── GoalSetter
├── ProteinModal (new)
│   ├── MealList (queries MealLog)
│   └── GoalSetter
└── SleepModal (new)
    └── GoalSetter
```

---

## Components

### 1. ChartToggle

A slim, animated button that controls the visibility of the `StepHistoryChart` on the Dashboard.

**File:** `src/components/ChartToggle.tsx`

```typescript
import { useRef, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Text } from 'react-native-paper';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withSpring,
} from 'react-native-reanimated';
import { colors, radius, spacing } from '../constants/theme';

type ChartToggleProps = {
  children: React.ReactNode; // StepHistoryChart
};

export function ChartToggle({ children }: ChartToggleProps) {
  const [expanded, setExpanded] = useState(false);
  const height = useSharedValue(0);

  const animatedStyle = useAnimatedStyle(() => ({
    height: height.value,
    overflow: 'hidden',
  }));

  const toggle = () => {
    const next = !expanded;
    setExpanded(next);
    height.value = withSpring(next ? measuredHeight : 0, {
      damping: 18,
      stiffness: 120,
    });
  };

  // measuredHeight determined via onLayout of content
  const [measuredHeight, setMeasuredHeight] = useState(300);

  return (
    <View>
      <Pressable style={styles.toggleButton} onPress={toggle}>
        <Text style={styles.toggleLabel}>Step History</Text>
        <MaterialCommunityIcons
          name={expanded ? 'chevron-up' : 'chevron-down'}
          size={20}
          color={colors.mutedText}
        />
      </Pressable>
      <Animated.View style={animatedStyle}>
        <View onLayout={(e) => setMeasuredHeight(e.nativeEvent.layout.height)}>
          {children}
        </View>
      </Animated.View>
    </View>
  );
}
```

### 2. ProgressRing

A reusable circular progress indicator used across all modals.

**File:** `src/components/ProgressRing.tsx`

```typescript
import { View, StyleSheet } from 'react-native';
import { Text } from 'react-native-paper';
import Svg, { Circle } from 'react-native-svg';
import { colors } from '../constants/theme';

type ProgressRingProps = {
  current: number;
  goal: number;
  size?: number;
  strokeWidth?: number;
  accent?: string;
  label?: string;
};

export function ProgressRing({
  current,
  goal,
  size = 120,
  strokeWidth = 10,
  accent = colors.primary,
  label,
}: ProgressRingProps) {
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const progress = goal > 0 ? Math.min(current / goal, 1) : 0;
  const strokeDashoffset = circumference * (1 - progress);

  return (
    <View style={[styles.container, { width: size, height: size }]}>
      <Svg width={size} height={size}>
        <Circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          stroke="rgba(255,255,255,0.06)"
          strokeWidth={strokeWidth}
          fill="transparent"
        />
        <Circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          stroke={accent}
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          fill="transparent"
          strokeDasharray={`${circumference}`}
          strokeDashoffset={strokeDashoffset}
          transform={`rotate(-90 ${size / 2} ${size / 2})`}
        />
      </Svg>
      <View style={styles.labelContainer}>
        <Text style={styles.valueText}>{Math.round(progress * 100)}%</Text>
        {label && <Text style={styles.labelText}>{label}</Text>}
      </View>
    </View>
  );
}
```

**Progress Calculation Logic (pure, testable):**

```typescript
export function calculateProgress(current: number, goal: number): number {
  if (goal <= 0) return 0;
  return Math.max(0, Math.min(current / goal, 1));
}
```

### 3. GoalSetter

A reusable section for viewing and updating a daily goal.

**File:** `src/components/GoalSetter.tsx`

```typescript
import { useState, useEffect } from 'react';
import { View, TextInput, StyleSheet } from 'react-native';
import { Text, Button } from 'react-native-paper';
import { colors, radius, spacing } from '../constants/theme';

type GoalSetterProps = {
  currentGoal: number;
  unit: string;
  accent?: string;
  onSave: (newGoal: number) => void;
};

export function GoalSetter({
  currentGoal,
  unit,
  accent = colors.primary,
  onSave,
}: GoalSetterProps) {
  const [input, setInput] = useState(currentGoal.toString());

  useEffect(() => {
    setInput(currentGoal.toString());
  }, [currentGoal]);

  const handleSave = () => {
    const parsed = parseInt(input.replace(/[^0-9]/g, ''), 10);
    if (!isNaN(parsed) && parsed > 0) {
      onSave(parsed);
    }
  };

  return (
    <View style={styles.container}>
      <Text style={styles.title}>Daily Goal</Text>
      <View style={styles.row}>
        <TextInput
          style={[styles.input, { borderColor: `${accent}55` }]}
          value={input}
          onChangeText={setInput}
          keyboardType="numeric"
          placeholderTextColor={colors.mutedText}
        />
        <Text style={styles.unit}>{unit}</Text>
      </View>
      <Button
        mode="contained"
        onPress={handleSave}
        style={{ backgroundColor: accent, borderRadius: radius.md }}
      >
        Update Goal
      </Button>
    </View>
  );
}
```

### 4. StepsModal

**File:** `src/components/modals/StepsModal.tsx`

```typescript
import { Modal, Pressable, ScrollView, View, StyleSheet } from 'react-native';
import { Text } from 'react-native-paper';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { ProgressRing } from '../ProgressRing';
import { StepHistoryChart } from '../StepHistoryChart';
import { GoalSetter } from '../GoalSetter';
import { colors, radius, spacing } from '../../constants/theme';
import type { StepRecord } from '../../services/healthConnect';

type StepsModalProps = {
  visible: boolean;
  onClose: () => void;
  steps: number;
  stepGoal: number;
  distanceKm: number;
  caloriesFromSteps: number;
  stepHistory: StepRecord[];
  historyLoading: boolean;
  onToggleDays: (days: number) => void;
  onSaveGoal: (goal: number) => void;
};

export function StepsModal({
  visible,
  onClose,
  steps,
  stepGoal,
  distanceKm,
  caloriesFromSteps,
  stepHistory,
  historyLoading,
  onToggleDays,
  onSaveGoal,
}: StepsModalProps) {
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={styles.overlay} onPress={onClose}>
        <Pressable style={styles.container} onPress={(e) => e.stopPropagation()}>
          <ScrollView showsVerticalScrollIndicator={false}>
            {/* Header */}
            <View style={styles.header}>
              <Text style={styles.title}>Steps</Text>
              <Pressable onPress={onClose} style={styles.closeBtn}>
                <MaterialCommunityIcons name="close" size={24} color={colors.text} />
              </Pressable>
            </View>

            {/* Progress Ring */}
            <View style={styles.ringSection}>
              <ProgressRing
                current={steps}
                goal={stepGoal}
                accent={colors.primary}
                label={`${steps.toLocaleString()} / ${stepGoal.toLocaleString()}`}
              />
            </View>

            {/* Stats Row */}
            <View style={styles.statsRow}>
              <StatChip icon="map-marker-distance" label="Distance" value={`${distanceKm.toFixed(2)} km`} />
              <StatChip icon="fire" label="Calories" value={`${caloriesFromSteps} kcal`} />
              <StatChip icon="flag-checkered" label="Goal" value={stepGoal.toLocaleString()} />
            </View>

            {/* Step History Chart */}
            <StepHistoryChart
              history={stepHistory}
              stepGoal={stepGoal}
              loading={historyLoading}
              onToggleDays={onToggleDays}
            />

            {/* Goal Setter */}
            <GoalSetter
              currentGoal={stepGoal}
              unit="steps"
              accent={colors.primary}
              onSave={onSaveGoal}
            />
          </ScrollView>
        </Pressable>
      </Pressable>
    </Modal>
  );
}
```

### 5. CaloriesModal

**File:** `src/components/modals/CaloriesModal.tsx`

```typescript
type CaloriesModalProps = {
  visible: boolean;
  onClose: () => void;
  totalCalories: number;
  calorieGoal: number;
  activeCalories: number;   // derived from steps
  restingCalories: number;  // totalCalories - activeCalories
  onSaveGoal: (goal: number) => void;
};
```

**Calorie Breakdown Calculation (pure, testable):**

```typescript
export function calculateCalorieBreakdown(
  totalCalories: number,
  caloriesFromSteps: number
): { active: number; resting: number } {
  const active = Math.min(caloriesFromSteps, totalCalories);
  const resting = Math.max(0, totalCalories - active);
  return { active, resting };
}
```

The invariant: `active + resting === totalCalories` always holds.

### 6. ProteinModal

**File:** `src/components/modals/ProteinModal.tsx`

```typescript
type ProteinModalProps = {
  visible: boolean;
  onClose: () => void;
  proteinTotal: number;
  proteinGoal: number;
  todayMeals: MealLogEntry[];
  onAddProtein: (grams: number) => void;
  onAddMeal: (name: string, grams: number) => void;
  onSaveGoal: (goal: number) => void;
};

export type MealLogEntry = {
  id: number;
  meal_name: string;
  protein_grams: number;
  logged_at: string;
  date: string;
};
```

### 7. SleepModal

**File:** `src/components/modals/SleepModal.tsx`

```typescript
type SleepModalProps = {
  visible: boolean;
  onClose: () => void;
  sleepHours: number;
  sleepGoal: number;
  onLogSleep: (hours: number) => void;
  onSaveGoal: (goal: number) => void;
};

export type SleepLogEntry = {
  id: number;
  sleep_hours: number;
  date: string;
  logged_at: string;
};
```

---

## Data Models

### MealLog Table

```sql
CREATE TABLE IF NOT EXISTS MealLog (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  meal_name TEXT NOT NULL,
  protein_grams REAL NOT NULL,
  logged_at TEXT NOT NULL,
  date TEXT NOT NULL
);
```

### SleepLog Table

```sql
CREATE TABLE IF NOT EXISTS SleepLog (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  sleep_hours REAL NOT NULL,
  date TEXT NOT NULL,
  logged_at TEXT NOT NULL
);
```

---

## Interfaces — Database Layer

New functions added to `src/services/offlineDatabase.ts`:

```typescript
// --- MealLog ---

export type MealLogEntry = {
  id: number;
  meal_name: string;
  protein_grams: number;
  logged_at: string;
  date: string;
};

export async function insertMealLog(
  mealName: string,
  proteinGrams: number,
  date?: string
): Promise<void> {
  const db = await initializeDatabase();
  const dateKey = date ?? getTodayDateKey();
  const loggedAt = new Date().toISOString();
  await db.runAsync(
    `INSERT INTO MealLog (meal_name, protein_grams, logged_at, date) VALUES (?, ?, ?, ?)`,
    [mealName, proteinGrams, loggedAt, dateKey]
  );
}

export async function getMealLogsByDate(date?: string): Promise<MealLogEntry[]> {
  const db = await initializeDatabase();
  const dateKey = date ?? getTodayDateKey();
  return db.getAllAsync<MealLogEntry>(
    `SELECT * FROM MealLog WHERE date = ? ORDER BY logged_at DESC`,
    [dateKey]
  );
}

// --- SleepLog ---

export type SleepLogEntry = {
  id: number;
  sleep_hours: number;
  date: string;
  logged_at: string;
};

export async function insertSleepLog(
  sleepHours: number,
  date?: string
): Promise<void> {
  const db = await initializeDatabase();
  const dateKey = date ?? getTodayDateKey();
  const loggedAt = new Date().toISOString();
  await db.runAsync(
    `INSERT INTO SleepLog (sleep_hours, logged_at, date) VALUES (?, ?, ?)`,
    [sleepHours, loggedAt, dateKey]
  );
}

export async function getSleepLogsByDate(date?: string): Promise<SleepLogEntry[]> {
  const db = await initializeDatabase();
  const dateKey = date ?? getTodayDateKey();
  return db.getAllAsync<SleepLogEntry>(
    `SELECT * FROM SleepLog WHERE date = ? ORDER BY logged_at DESC`,
    [dateKey]
  );
}

export async function getTotalSleepByDate(date?: string): Promise<number> {
  const db = await initializeDatabase();
  const dateKey = date ?? getTodayDateKey();
  const result = await db.getFirstAsync<{ total: number }>(
    `SELECT COALESCE(SUM(sleep_hours), 0) as total FROM SleepLog WHERE date = ?`,
    [dateKey]
  );
  return result?.total ?? 0;
}
```

### Updated `initializeDatabase()`

The existing `initializeDatabase` function must be extended with:

```sql
CREATE TABLE IF NOT EXISTS MealLog (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  meal_name TEXT NOT NULL,
  protein_grams REAL NOT NULL,
  logged_at TEXT NOT NULL,
  date TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS SleepLog (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  sleep_hours REAL NOT NULL,
  date TEXT NOT NULL,
  logged_at TEXT NOT NULL
);
```

---

## Interfaces — Goal Persistence

Goal updates flow through the existing `useUserStore.updateGoals()` method:

```typescript
// Already exists in useUserStore.ts
updateGoals: (goals: Partial<Pick<UserProfile, 'stepGoal' | 'calorieGoal' | 'proteinGoal' | 'waterGoal' | 'sleepGoal'>>) => void;
```

Each modal calls this via a callback prop:

```typescript
// In DashboardScreen
const handleSaveGoal = (metric: string, newGoal: number) => {
  if (metric === 'steps') updateGoals({ stepGoal: newGoal });
  if (metric === 'calories') updateGoals({ calorieGoal: newGoal });
  if (metric === 'protein') updateGoals({ proteinGoal: newGoal });
  if (metric === 'sleep') updateGoals({ sleepGoal: newGoal });
};
```

---

## Error Handling

| Scenario | Handling |
|----------|----------|
| Goal input is empty or non-numeric | GoalSetter rejects save silently (button no-op) |
| Goal input is zero or negative | GoalSetter rejects save silently |
| SQLite insert fails | Catch error, log to console, show no data in list |
| Step tracker source is 'none' | Modals display 0 values with placeholder text |
| MealLog/SleepLog query returns empty | Show empty state message in modal |

---

## File Structure

```
src/
├── components/
│   ├── ChartToggle.tsx          (new)
│   ├── ProgressRing.tsx         (new)
│   ├── GoalSetter.tsx           (new)
│   ├── modals/
│   │   ├── StepsModal.tsx       (new)
│   │   ├── CaloriesModal.tsx    (new)
│   │   ├── ProteinModal.tsx     (new)
│   │   └── SleepModal.tsx       (new)
│   ├── MetricCard.tsx           (unchanged)
│   ├── StepHistoryChart.tsx     (unchanged)
│   └── MetricDetailsModal.tsx   (deprecated, import removed from Dashboard)
├── services/
│   └── offlineDatabase.ts       (extended with MealLog/SleepLog tables + queries)
├── utils/
│   └── metrics.ts               (new — pure calculation functions)
├── store/
│   └── useUserStore.ts          (unchanged)
└── screens/
    └── DashboardScreen.tsx      (refactored — uses new modals + ChartToggle)
```

---

## Pure Utility Functions

**File:** `src/utils/metrics.ts`

```typescript
/**
 * Calculate progress as a clamped ratio between 0 and 1.
 */
export function calculateProgress(current: number, goal: number): number {
  if (goal <= 0) return 0;
  return Math.max(0, Math.min(current / goal, 1));
}

/**
 * Break down total calories into active (from steps) and resting components.
 * Invariant: active + resting === totalCalories
 */
export function calculateCalorieBreakdown(
  totalCalories: number,
  caloriesFromSteps: number
): { active: number; resting: number } {
  const active = Math.max(0, Math.min(caloriesFromSteps, totalCalories));
  const resting = Math.max(0, totalCalories - active);
  return { active, resting };
}

/**
 * Parse a numeric goal from user input string. Returns null if invalid.
 */
export function parseGoalInput(input: string): number | null {
  const cleaned = input.replace(/[^0-9]/g, '');
  const parsed = parseInt(cleaned, 10);
  if (isNaN(parsed) || parsed <= 0) return null;
  return parsed;
}
```

---

## Correctness Properties

*A property is a characteristic or behavior that should hold true across all valid executions of a system — essentially, a formal statement about what the system should do. Properties serve as the bridge between human-readable specifications and machine-verifiable correctness guarantees.*

### Property 1: Progress calculation is clamped between 0 and 1

*For any* non-negative current value and any goal value, `calculateProgress(current, goal)` SHALL return a number in the range [0, 1] where the result equals `min(current / goal, 1)` when goal > 0, and equals 0 when goal <= 0.

**Validates: Requirements 2.2, 3.2**

### Property 2: Goal persistence round-trip

*For any* metric type (steps, calories, protein, sleep) and *for any* valid positive integer goal value, calling `updateGoals` with that value SHALL result in the UserStore's `user` object containing the updated goal at the corresponding field, and reading it back SHALL return the same value.

**Validates: Requirements 2.8, 3.5, 4.7, 5.6**

### Property 3: Calorie breakdown invariant

*For any* non-negative total calories value and *for any* non-negative caloriesFromSteps value, `calculateCalorieBreakdown(totalCalories, caloriesFromSteps)` SHALL produce `{ active, resting }` such that `active + resting === totalCalories`, `active >= 0`, and `resting >= 0`.

**Validates: Requirements 3.3**

### Property 4: MealLog persistence round-trip

*For any* valid meal name (non-empty string) and *for any* non-negative protein grams value, inserting a meal entry via `insertMealLog(name, grams, date)` then querying via `getMealLogsByDate(date)` SHALL return a list containing an entry with the same meal_name and protein_grams values.

**Validates: Requirements 4.4**

### Property 5: SleepLog persistence round-trip

*For any* positive sleep hours value, inserting a sleep entry via `insertSleepLog(hours, date)` then querying via `getSleepLogsByDate(date)` SHALL return a list containing an entry with the same sleep_hours value and matching date.

**Validates: Requirements 5.3**

### Property 6: MealLog date filtering correctness

*For any* set of meal log entries spread across multiple dates, querying `getMealLogsByDate(targetDate)` SHALL return only entries whose `date` field equals `targetDate`, and the results SHALL be ordered by `logged_at` descending (newest first).

**Validates: Requirements 6.3**

### Property 7: SleepLog date filtering correctness

*For any* set of sleep log entries spread across multiple dates, querying `getSleepLogsByDate(targetDate)` SHALL return only entries whose `date` field equals `targetDate`, and the results SHALL be ordered by `logged_at` descending (newest first).

**Validates: Requirements 7.3**
