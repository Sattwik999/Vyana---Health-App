# Requirements Document

## Introduction

Redesign of the metric detail modals in the Vyana health app dashboard. The existing generic MetricDetailsModal is replaced by four dedicated modal components (StepsModal, CaloriesModal, ProteinModal, SleepModal), each with metric-specific content. The inline Step History Chart on the dashboard is converted to a slim animated expand/collapse toggle. New SQLite tables (MealLog, SleepLog) are introduced for manual meal and sleep logging persistence.

## Glossary

- **Dashboard**: The main screen of the Vyana app displaying metric cards, weather, and motivational content.
- **StepsModal**: A dedicated full-screen bottom-sheet modal displaying step-related insights and goal settings.
- **CaloriesModal**: A dedicated full-screen bottom-sheet modal displaying calorie burn insights and goal settings.
- **ProteinModal**: A dedicated full-screen bottom-sheet modal for manual protein/meal logging and goal settings.
- **SleepModal**: A dedicated full-screen bottom-sheet modal for manual sleep logging and goal settings.
- **StepHistoryChart**: An existing reusable bar chart component with 7D/30D toggle, gradient bars, and stats row.
- **ChartToggle**: A slim animated button on the Dashboard that expands and collapses the StepHistoryChart.
- **MealLog**: A new SQLite table storing individual meal entries with protein amounts.
- **SleepLog**: A new SQLite table storing individual sleep session entries.
- **ProgressRing**: A circular progress indicator showing current value relative to a daily goal.
- **GoalSetter**: A reusable UI section within each modal allowing the user to view and update a daily goal value.
- **OfflineDatabase**: The SQLite-based persistence layer using expo-sqlite (offlineDatabase.ts).
- **UserStore**: The Zustand-based state management store (useUserStore.ts) holding user profile and goals.

## Requirements

### Requirement 1: Step History Chart Collapse Toggle

**User Story:** As a user, I want the step history chart on the dashboard to be hidden behind a slim expand/collapse button, so that the dashboard is less cluttered while still providing quick access to step history.

#### Acceptance Criteria

1. THE Dashboard SHALL display a slim ChartToggle button in place of the inline StepHistoryChart by default.
2. WHEN the user taps the ChartToggle button while the chart is collapsed, THE ChartToggle SHALL expand the StepHistoryChart into view using a spring or ease animation with a smooth slide-down transition.
3. WHEN the user taps the ChartToggle button while the chart is expanded, THE ChartToggle SHALL collapse the StepHistoryChart out of view using a spring or ease animation with a smooth slide-up transition.
4. THE ChartToggle SHALL indicate the current expanded or collapsed state via an icon or chevron direction.

### Requirement 2: Steps Modal

**User Story:** As a user, I want a dedicated Steps modal with rich step data, so that I can see my step progress, history chart, distance, and calorie contribution in one place.

#### Acceptance Criteria

1. WHEN the user taps the Steps metric card on the Dashboard, THE Dashboard SHALL open the StepsModal component.
2. THE StepsModal SHALL display a ProgressRing showing the current step count relative to the daily step goal.
3. THE StepsModal SHALL embed the existing StepHistoryChart component with 7D/30D toggle support.
4. THE StepsModal SHALL display the daily step goal value.
5. THE StepsModal SHALL display the distance walked in kilometers derived from the step tracker.
6. THE StepsModal SHALL display an estimated calories-from-steps value derived from the step tracker.
7. THE StepsModal SHALL include a GoalSetter section that allows the user to update the daily step goal.
8. WHEN the user saves a new step goal in the StepsModal, THE UserStore SHALL persist the updated stepGoal value.

### Requirement 3: Calories Modal

**User Story:** As a user, I want a dedicated Calories modal showing burn breakdown and goal controls, so that I can understand how my calories are burned and adjust my target.

#### Acceptance Criteria

1. WHEN the user taps the Calories metric card on the Dashboard, THE Dashboard SHALL open the CaloriesModal component.
2. THE CaloriesModal SHALL display the total calories burned today as progress toward the daily calorie goal.
3. THE CaloriesModal SHALL display an estimated breakdown showing active calories from steps and resting calories.
4. THE CaloriesModal SHALL include a GoalSetter section that allows the user to update the daily calorie goal.
5. WHEN the user saves a new calorie goal in the CaloriesModal, THE UserStore SHALL persist the updated calorieGoal value.

### Requirement 4: Protein Modal

**User Story:** As a user, I want a dedicated Protein modal where I can log meals and track protein intake, so that I can monitor my daily protein consumption toward my goal.

#### Acceptance Criteria

1. WHEN the user taps the Protein metric card on the Dashboard, THE Dashboard SHALL open the ProteinModal component.
2. THE ProteinModal SHALL display an "Add Protein" button that allows the user to log a standalone protein amount.
3. THE ProteinModal SHALL display an "Add Meal" button that allows the user to log a meal entry with a name and protein amount.
4. WHEN the user submits a meal entry via the ProteinModal, THE OfflineDatabase SHALL insert a new row into the MealLog table containing the meal name, protein grams, and timestamp.
5. THE ProteinModal SHALL display a list of meals logged today retrieved from the MealLog table.
6. THE ProteinModal SHALL include a GoalSetter section that allows the user to update the daily protein goal.
7. WHEN the user saves a new protein goal in the ProteinModal, THE UserStore SHALL persist the updated proteinGoal value.

### Requirement 5: Sleep Modal

**User Story:** As a user, I want a dedicated Sleep modal where I can manually log sleep hours and set a goal, so that I can track my rest patterns.

#### Acceptance Criteria

1. WHEN the user taps the Sleep metric card on the Dashboard, THE Dashboard SHALL open the SleepModal component.
2. THE SleepModal SHALL provide an input for the user to manually log sleep hours for today.
3. WHEN the user submits a sleep entry via the SleepModal, THE OfflineDatabase SHALL insert a new row into the SleepLog table containing the sleep hours and date.
4. THE SleepModal SHALL display the total sleep hours logged today retrieved from the SleepLog table.
5. THE SleepModal SHALL include a GoalSetter section that allows the user to update the daily sleep goal.
6. WHEN the user saves a new sleep goal in the SleepModal, THE UserStore SHALL persist the updated sleepGoal value.

### Requirement 6: MealLog Table Schema

**User Story:** As the system, I need a persistent table for meal entries, so that protein logging data survives app restarts.

#### Acceptance Criteria

1. THE OfflineDatabase SHALL create a MealLog table during database initialization if the table does not already exist.
2. THE MealLog table SHALL contain columns for id (integer primary key), meal_name (text), protein_grams (real), logged_at (text ISO timestamp), and date (text date key).
3. WHEN queried for a specific date, THE OfflineDatabase SHALL return all MealLog rows matching that date ordered by logged_at descending.

### Requirement 7: SleepLog Table Schema

**User Story:** As the system, I need a persistent table for sleep entries, so that sleep logging data survives app restarts.

#### Acceptance Criteria

1. THE OfflineDatabase SHALL create a SleepLog table during database initialization if the table does not already exist.
2. THE SleepLog table SHALL contain columns for id (integer primary key), sleep_hours (real), date (text date key), and logged_at (text ISO timestamp).
3. WHEN queried for a specific date, THE OfflineDatabase SHALL return all SleepLog rows matching that date ordered by logged_at descending.

### Requirement 8: Modal Theming and Consistency

**User Story:** As a user, I want all modals to follow the app dark theme and include a goal setter, so that the experience feels consistent and polished.

#### Acceptance Criteria

1. THE StepsModal, CaloriesModal, ProteinModal, and SleepModal SHALL use the app dark theme colors (background #0B0F14, primary #22C55E, secondary #3B82F6).
2. THE StepsModal and ProteinModal SHALL use the primary accent color (#22C55E) for progress indicators.
3. THE CaloriesModal and SleepModal SHALL use the secondary accent color (#3B82F6) for progress indicators.
4. WHEN any modal is opened, THE modal SHALL animate into view from the bottom of the screen using a slide animation.
5. WHEN the user taps outside the modal content area or presses the close button, THE modal SHALL dismiss and return focus to the Dashboard.

### Requirement 9: Removal of Generic MetricDetailsModal

**User Story:** As a developer, I want the generic MetricDetailsModal usage removed from the Dashboard, so that it is fully replaced by the dedicated modal components.

#### Acceptance Criteria

1. THE Dashboard SHALL render StepsModal, CaloriesModal, ProteinModal, and SleepModal as separate components instead of the generic MetricDetailsModal.
2. THE Dashboard SHALL pass the active metric state to the corresponding dedicated modal for visibility control.
