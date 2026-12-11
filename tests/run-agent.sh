#!/bin/sh
# Offline tests for the chat agent, repeats, reminders, tools, exercise pictures and saved workouts. No network, no device.
set -eu
cd "$(dirname "$0")/.."
out=$(mktemp -d)
trap 'rm -rf "$out"' EXIT
node_modules/.bin/tsc --ignoreConfig --module commonjs --moduleResolution node --outDir "$out" --rootDir src --ignoreDeprecations 6.0 src/services/agent/agent.ts src/data/exerciseDetails.ts src/data/workoutPlans.ts src/data/planCovers.ts src/utils/exerciseCatalog.ts src/utils/figureGeometry.ts src/store/useWorkoutStore.ts src/store/useSavedWorkoutStore.ts src/store/useWorkoutPlanStore.ts src/utils/workoutStart.ts src/utils/workoutSummary.ts src/utils/workoutProgress.ts src/utils/workoutCoach.ts src/utils/workoutCalories.ts src/services/nutrition/breakfast.ts src/utils/exerciseMatch.ts src/utils/today.ts src/utils/weightSuggestion.ts --target es2022 --skipLibCheck --esModuleInterop --types node
NODE_PATH="$PWD/node_modules" TZ=Asia/Kolkata node tests/agent.cjs "$out" "$out/test.db"
