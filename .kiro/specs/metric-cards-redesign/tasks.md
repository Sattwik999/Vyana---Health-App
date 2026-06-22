# Implementation Plan: Metric Cards Redesign

## Overview

Replace the generic MetricDetailsModal on the Dashboard with four dedicated metric modals (Steps, Calories, Protein, Sleep), add a collapsible ChartToggle for the inline step history chart, create shared ProgressRing and GoalSetter components, introduce MealLog and SleepLog SQLite tables, and add pure utility functions for metric calculations.

## Tasks

- [x] 1. Create utility functions and database layer
  - [x] 1.1 Create `src/utils/metrics.ts` with pure calculation functions
    - Implement `calculateProgress(current, goal)` returning clamped [0, 1] ratio
    - Implement `calculateCalorieBreakdown(totalCalories, caloriesFromSteps)` returning `{ active, resting }` with invariant `active + resting === totalCalories`
    - Implement `parseGoalInput(input)` returning parsed positive integer or null
    - _Requirements: 2.2, 3.2, 3.3_

  - [ ]* 1.2 Write property tests for `calculateProgress`
    - **Property 1: Progress calculation is clamped between 0 and 1**
    - **Validates: Requirements 2.2, 3.2**

  - [ ]* 1.3 Write property tests for `calculateCalorieBreakdown`
    - **Property 3: Calorie breakdown invariant**
    - Verify `active + resting === totalCalories`, `active >= 0`, `resting >= 0` for all non-negative inputs
    - **Validates: Requirements 3.3**

  - [x] 1.4 Extend `src/services/offlineDatabase.ts` with MealLog and SleepLog tables
    - Add `CREATE TABLE IF NOT EXISTS MealLog` statement to `initializeDatabase()`
    - Add `CREATE TABLE IF NOT EXISTS SleepLog` statement to `initializeDatabase()`
    - Implement `insertMealLog(mealName, proteinGrams, date?)` function
    - Implement `getMealLogsByDate(date?)` function returning entries ordered by `logged_at DESC`
    - Implement `insertSleepLog(sleepHours, date?)` function
    - Implement `getSleepLogsByDate(date?)` function returning entries ordered by `logged_at DESC`
    - Implement `getTotalSleepByDate(date?)` function returning sum of sleep_hours
    - Export `MealLogEntry` and `SleepLogEntry` types
    - _Requirements: 6.1, 6.2, 6.3, 7.1, 7.2, 7.3_

  - [ ]* 1.5 Write property tests for MealLog persistence
    - **Property 4: MealLog persistence round-trip**
    - **Property 6: MealLog date filtering correctness**
    - **Validates: Requirements 4.4, 6.3**

  - [ ]* 1.6 Write property tests for SleepLog persistence
    - **Property 5: SleepLog persistence round-trip**
    - **Property 7: SleepLog date filtering correctness**
    - **Validates: Requirements 5.3, 7.3**

- [x] 2. Create shared UI components
  - [x] 2.1 Create `src/components/ProgressRing.tsx`
    - Implement circular SVG progress ring with configurable size, strokeWidth, accent color
    - Use `react-native-svg` Circle elements with `strokeDasharray`/`strokeDashoffset`
    - Display percentage text and optional label in center
    - Use `calculateProgress` from `utils/metrics.ts`
    - _Requirements: 2.2, 3.2, 8.2, 8.3_

  - [x] 2.2 Create `src/components/GoalSetter.tsx`
    - Implement goal input field with numeric keyboard
    - Add "Update Goal" button that calls `onSave` callback with parsed value
    - Use `parseGoalInput` from `utils/metrics.ts` to validate input
    - Reject empty, non-numeric, zero, or negative inputs silently
    - Accept configurable `accent` color and `unit` label
    - _Requirements: 2.7, 3.4, 4.6, 5.5_

  - [x] 2.3 Create `src/components/ChartToggle.tsx`
    - Implement slim pressable button with "Step History" label and chevron icon
    - Use `react-native-reanimated` `useSharedValue` + `withSpring` for height animation
    - Toggle between expanded (show children) and collapsed (height 0) states
    - Use `onLayout` to measure content height dynamically
    - Chevron icon points down when collapsed, up when expanded
    - _Requirements: 1.1, 1.2, 1.3, 1.4_

  - [ ]* 2.4 Write unit tests for ProgressRing, GoalSetter, and ChartToggle
    - Test ProgressRing renders correct percentage for various current/goal combos
    - Test GoalSetter rejects invalid inputs and calls onSave with valid parsed numbers
    - Test ChartToggle toggles expanded state on press
    - _Requirements: 1.1, 1.4, 2.2, 2.7_

- [x] 3. Checkpoint
  - Ensure all tests pass, ask the user if questions arise.

- [x] 4. Create dedicated metric modals
  - [x] 4.1 Create `src/components/modals/StepsModal.tsx`
    - Implement full-screen bottom-sheet modal with slide animation
    - Include ProgressRing showing steps vs stepGoal with primary accent (#22C55E)
    - Include stats row with distance (km), calories-from-steps, and goal value
    - Embed existing StepHistoryChart with 7D/30D toggle via `onToggleDays` prop
    - Include GoalSetter for step goal updates
    - Handle overlay press and close button for dismissal
    - Apply dark theme colors (background #0B0F14)
    - _Requirements: 2.1, 2.2, 2.3, 2.4, 2.5, 2.6, 2.7, 2.8, 8.1, 8.2, 8.4, 8.5_

  - [x] 4.2 Create `src/components/modals/CaloriesModal.tsx`
    - Implement full-screen bottom-sheet modal with slide animation
    - Include ProgressRing showing total calories vs calorieGoal with secondary accent (#3B82F6)
    - Display calorie breakdown: active calories (from steps) and resting calories
    - Use `calculateCalorieBreakdown` from `utils/metrics.ts`
    - Include GoalSetter for calorie goal updates
    - Handle overlay press and close button for dismissal
    - Apply dark theme colors (background #0B0F14)
    - _Requirements: 3.1, 3.2, 3.3, 3.4, 3.5, 8.1, 8.3, 8.4, 8.5_

  - [x] 4.3 Create `src/components/modals/ProteinModal.tsx`
    - Implement full-screen bottom-sheet modal with slide animation
    - Include ProgressRing showing protein total vs proteinGoal with primary accent (#22C55E)
    - Add "Add Protein" button for logging standalone protein amount
    - Add "Add Meal" button with name + protein grams input fields
    - Display scrollable list of today's meals from `todayMeals` prop
    - Include GoalSetter for protein goal updates
    - Handle overlay press and close button for dismissal
    - Apply dark theme colors (background #0B0F14)
    - _Requirements: 4.1, 4.2, 4.3, 4.4, 4.5, 4.6, 4.7, 8.1, 8.2, 8.4, 8.5_

  - [x] 4.4 Create `src/components/modals/SleepModal.tsx`
    - Implement full-screen bottom-sheet modal with slide animation
    - Include ProgressRing showing sleep hours vs sleepGoal with secondary accent (#3B82F6)
    - Add numeric input for logging sleep hours
    - Display total sleep hours logged today
    - Include GoalSetter for sleep goal updates
    - Handle overlay press and close button for dismissal
    - Apply dark theme colors (background #0B0F14)
    - _Requirements: 5.1, 5.2, 5.3, 5.4, 5.5, 5.6, 8.1, 8.3, 8.4, 8.5_

  - [ ]* 4.5 Write unit tests for metric modals
    - Test StepsModal renders ProgressRing, StepHistoryChart, GoalSetter, and stats
    - Test CaloriesModal displays breakdown correctly
    - Test ProteinModal add-meal flow inserts entry and refreshes list
    - Test SleepModal log-sleep flow inserts entry and updates total
    - _Requirements: 2.1, 3.1, 4.1, 5.1_

- [x] 5. Checkpoint
  - Ensure all tests pass, ask the user if questions arise.

- [x] 6. Integrate into Dashboard
  - [x] 6.1 Refactor `src/screens/DashboardScreen.tsx` to use new modals and ChartToggle
    - Remove import and usage of `MetricDetailsModal`
    - Add state variables for controlling each modal's visibility (e.g., `stepsModalVisible`, `caloriesModalVisible`, `proteinModalVisible`, `sleepModalVisible`)
    - Wire MetricCard (steps) `onPress` to open StepsModal
    - Wire MetricCard (calories) `onPress` to open CaloriesModal
    - Wire MetricCard (protein) `onPress` to open ProteinModal
    - Wire MetricCard (sleep) `onPress` to open SleepModal
    - Add `handleSaveGoal` function that delegates to `useUserStore.updateGoals()`
    - Fetch today's meal logs via `getMealLogsByDate()` and pass to ProteinModal
    - Fetch today's sleep total via `getTotalSleepByDate()` and pass to SleepModal
    - _Requirements: 9.1, 9.2, 2.1, 2.8, 3.1, 3.5, 4.1, 4.7, 5.1, 5.6_

  - [x] 6.2 Replace inline StepHistoryChart with ChartToggle wrapper in DashboardScreen
    - Wrap existing StepHistoryChart inside ChartToggle component
    - Chart starts collapsed by default, expandable via toggle button
    - _Requirements: 1.1, 1.2, 1.3, 1.4_

  - [ ]* 6.3 Write integration tests for Dashboard modal opening
    - Test tapping Steps card opens StepsModal
    - Test tapping Calories card opens CaloriesModal
    - Test tapping Protein card opens ProteinModal
    - Test tapping Sleep card opens SleepModal
    - Test ChartToggle expands and collapses StepHistoryChart
    - _Requirements: 2.1, 3.1, 4.1, 5.1, 9.1, 9.2_

- [x] 7. Final checkpoint
  - Ensure all tests pass, ask the user if questions arise.

## Notes

- Tasks marked with `*` are optional and can be skipped for faster MVP
- Each task references specific requirements for traceability
- Checkpoints ensure incremental validation
- Property tests validate universal correctness properties from the design document
- Unit tests validate specific examples and edge cases
- Dependencies (`react-native-reanimated`, `expo-linear-gradient`, `react-native-svg`) are already installed
- The existing `MetricDetailsModal.tsx` file is left in place (not deleted) but its import is removed from DashboardScreen

## Task Dependency Graph

```json
{
  "waves": [
    { "id": 0, "tasks": ["1.1", "1.4"] },
    { "id": 1, "tasks": ["1.2", "1.3", "1.5", "1.6", "2.1", "2.2", "2.3"] },
    { "id": 2, "tasks": ["2.4", "4.1", "4.2", "4.3", "4.4"] },
    { "id": 3, "tasks": ["4.5", "6.1", "6.2"] },
    { "id": 4, "tasks": ["6.3"] }
  ]
}
```
