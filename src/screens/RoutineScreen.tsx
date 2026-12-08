import { useEffect, useMemo, useRef, useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Text } from 'react-native-paper';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import * as Haptics from 'expo-haptics';
import * as Notifications from 'expo-notifications';
import Animated, { LinearTransition } from 'react-native-reanimated';

import { MonthCalendar } from '../components/routine/MonthCalendar';
import { TaskForm, type TaskFormValues } from '../components/routine/TaskForm';
import { TodoItem } from '../components/routine/TodoItem';
import {
  compareTasks,
  currentPeriod,
  hasPendingReminder,
  isDoneOn,
  isSameDay,
  occursOn,
  repeatOf,
  startOfMonth,
  toDateKey,
} from '../components/routine/routineHelpers';
import { colors, spacing } from '../constants/theme';
import type { RootStackParamList } from '../navigation/types';
import { cancelReminders, scheduleReminderIn, scheduleTaskReminders, type ReminderResult } from '../services/reminders';
import { useRoutineStore } from '../store/useRoutineStore';
import type { RoutineTask } from '../types/models';

// Show reminders while the app is open.
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

const PAGE_SIZE = 5;

type FormState = { mode: 'add' } | { mode: 'edit'; taskId: string } | null;

export function RoutineScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const insets = useSafeAreaInsets();
  const scrollRef = useRef<ScrollView>(null);
  const cardY = useRef(0);
  const todoSectionY = useRef(0);

  const tasks = useRoutineStore((s) => s.tasks);
  const addTask = useRoutineStore((s) => s.addTask);
  const updateTask = useRoutineStore((s) => s.updateTask);
  const toggleTask = useRoutineStore((s) => s.toggleTask);
  const deleteTask = useRoutineStore((s) => s.deleteTask);

  const [selectedDate, setSelectedDate] = useState(() => new Date());
  const [calendarMonth, setCalendarMonth] = useState(() => startOfMonth(new Date()));
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [form, setForm] = useState<FormState>(null);
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);

  useEffect(() => {
    (async () => {
      const { status } = await Notifications.getPermissionsAsync();
      if (status !== 'granted') {
        await Notifications.requestPermissionsAsync();
      }
    })();
  }, []);

  const dateKey = toDateKey(selectedDate);
  const isToday = isSameDay(selectedDate, new Date());

  const dayTasks = useMemo(
    () => tasks.filter((t) => occursOn(t, dateKey)).sort((a, b) => compareTasks(a, b, dateKey)),
    [tasks, dateKey],
  );
  // Dots mark one-off tasks only; a repeating task would dot every day.
  const markedDates = useMemo(
    () => new Set(tasks.filter((t) => !repeatOf(t)).map((t) => t.date)),
    [tasks],
  );
  const visibleTasks = dayTasks.slice(0, visibleCount);
  const doneCount = dayTasks.filter((t) => isDoneOn(t, dateKey)).length;

  // ─── Calendar ──────────────────────────────────────────────────────────────

  function selectDate(date: Date) {
    setSelectedDate(date);
    if (date.getMonth() !== calendarMonth.getMonth() || date.getFullYear() !== calendarMonth.getFullYear()) {
      setCalendarMonth(startOfMonth(date));
    }
    setVisibleCount(PAGE_SIZE);
    setExpandedId(null);
    // An open "add" form follows the new date; an edit form belongs to the old one.
    setForm((current) => (current?.mode === 'edit' ? null : current));
  }

  function shiftMonth(offset: number) {
    const next = new Date(calendarMonth.getFullYear(), calendarMonth.getMonth() + offset, 1);
    const lastDay = new Date(next.getFullYear(), next.getMonth() + 1, 0).getDate();
    selectDate(new Date(next.getFullYear(), next.getMonth(), Math.min(selectedDate.getDate(), lastDay)));
  }

  // ─── Tasks ─────────────────────────────────────────────────────────────────

  function startAdd() {
    setExpandedId(null);
    setForm({ mode: 'add' });
    setTimeout(() => {
      scrollRef.current?.scrollTo({ y: Math.max(0, cardY.current + todoSectionY.current - spacing.md), animated: true });
    }, 120);
  }

  function handleToggleComplete(task: RoutineTask) {
    toggleTask(task.id, dateKey);
    playToggleHaptic(!isDoneOn(task, dateKey));
  }

  async function handleSave(values: TaskFormValues) {
    if (!form) return;
    const repeat = values.repeat === 'none' ? undefined : values.repeat;

    if (form.mode === 'add') {
      const task: RoutineTask = {
        id: `task-${Date.now()}`,
        title: values.title,
        notes: values.notes,
        category: values.category,
        time: values.time,
        completed: false,
        recurringDaily: false,
        date: dateKey,
        repeat,
        remind: values.reminderEnabled && Boolean(values.time),
      };
      addTask({ ...task, ...(await remindersFor(values, task)) });
      setForm(null);
      return;
    }

    const task = tasks.find((t) => t.id === form.taskId);
    if (!task) {
      setForm(null);
      return;
    }

    const next: RoutineTask = {
      ...task,
      title: values.title,
      notes: values.notes,
      category: values.category,
      time: values.time,
      repeat,
      recurringDaily: false,
    };
    // Reschedule only when something the reminder depends on changed.
    if (values.reminderDirty || values.time !== task.time || repeat !== repeatOf(task)) {
      await cancelReminders(task.notificationIds);
      next.notificationIds = undefined;
      next.reminderAt = undefined;
      next.remind = values.reminderEnabled && Boolean(values.time);
      Object.assign(next, await remindersFor(values, next));
    }
    updateTask(task.id, next);
    setForm(null);
  }

  async function handleDelete(task: RoutineTask) {
    await cancelReminders(task.notificationIds);
    deleteTask(task.id);
    setForm(null);
    setExpandedId(null);
  }

  // ─── Render ────────────────────────────────────────────────────────────────

  return (
    <SafeAreaView style={styles.safeArea}>
      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
        <ScrollView
          ref={scrollRef}
          contentContainerStyle={[styles.scrollContent, { paddingBottom: 120 + insets.bottom }]}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="interactive"
        >
          <View style={styles.header}>
            <Text style={styles.kicker}>Routine</Text>
            <Text style={styles.headerDate}>
              {new Date().toLocaleDateString([], { weekday: 'long', month: 'long', day: 'numeric' })}
            </Text>
          </View>

          <View style={styles.card} onLayout={(e) => (cardY.current = e.nativeEvent.layout.y)}>
            {/* ═══ CALENDAR ═══ */}
            <View style={styles.section}>
              <MonthCalendar
                month={calendarMonth}
                selectedDate={selectedDate}
                markedDates={markedDates}
                onSelectDate={selectDate}
                onChangeMonth={shiftMonth}
                onTodayPress={() => selectDate(new Date())}
                onFocusPress={() => navigation.navigate('Pomodoro')}
              />
            </View>

            <View style={styles.divider} />

            {/* ═══ TO DO LIST ═══ */}
            <View style={styles.section} onLayout={(e) => (todoSectionY.current = e.nativeEvent.layout.y)}>
              <View style={styles.todoHeader}>
                <View>
                  <Text style={styles.sectionTitle}>To do list</Text>
                  {dayTasks.length > 0 ? (
                    <Text style={styles.progressText}>
                      {doneCount} of {dayTasks.length} done
                    </Text>
                  ) : null}
                </View>
                <Pressable
                  style={[styles.addButton, form?.mode === 'add' && styles.addButtonDisabled]}
                  onPress={startAdd}
                  disabled={form?.mode === 'add'}
                  accessibilityRole="button"
                  accessibilityLabel="Add task"
                >
                  <MaterialCommunityIcons name="plus" size={20} color={colors.primary} />
                  <Text style={styles.addText}>Add</Text>
                </Pressable>
              </View>

              {form?.mode === 'add' ? (
                <TaskForm
                  key="add"
                  mode="add"
                  initialValues={emptyFormValues()}
                  allowRelativeReminder={isToday}
                  onSave={handleSave}
                  onCancel={() => setForm(null)}
                />
              ) : null}

              <View style={styles.list}>
                {visibleTasks.map((task) =>
                  form?.mode === 'edit' && form.taskId === task.id ? (
                    <TaskForm
                      key={task.id}
                      mode="edit"
                      initialValues={formValuesFromTask(task)}
                      allowRelativeReminder={isToday}
                      onSave={handleSave}
                      onCancel={() => setForm(null)}
                      onDelete={() => handleDelete(task)}
                    />
                  ) : (
                    <TodoItem
                      key={task.id}
                      task={task}
                      done={isDoneOn(task, dateKey)}
                      expanded={expandedId === task.id}
                      onToggleExpand={() => setExpandedId((id) => (id === task.id ? null : task.id))}
                      onToggleComplete={() => handleToggleComplete(task)}
                      onDetail={() => setForm({ mode: 'edit', taskId: task.id })}
                    />
                  ),
                )}
              </View>

              {dayTasks.length === 0 && form?.mode !== 'add' ? (
                <Pressable style={styles.emptyState} onPress={startAdd} accessibilityRole="button">
                  <MaterialCommunityIcons name="calendar-check-outline" size={26} color={colors.mutedText} />
                  <Text style={styles.emptyTitle}>
                    {isToday ? 'Nothing planned for today' : 'Nothing planned for this day'}
                  </Text>
                  <Text style={styles.emptyText}>Tap to add a task</Text>
                </Pressable>
              ) : null}

              {dayTasks.length > visibleCount ? (
                <Animated.View layout={LinearTransition.duration(220)}>
                  <Pressable
                    style={styles.loadMore}
                    onPress={() => setVisibleCount((count) => count + PAGE_SIZE)}
                    accessibilityRole="button"
                    accessibilityLabel="Load more tasks"
                  >
                    <MaterialCommunityIcons name="plus" size={20} color={colors.primary} />
                    <Text style={styles.loadMoreText}>Load more</Text>
                  </Pressable>
                </Animated.View>
              ) : null}
            </View>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

// ═══ Helpers ═══

function emptyFormValues(): TaskFormValues {
  return {
    title: '',
    notes: '',
    category: currentPeriod(),
    time: '',
    repeat: 'none',
    reminderEnabled: false,
    reminderMinutes: 15,
    reminderDirty: false,
  };
}

function formValuesFromTask(task: RoutineTask): TaskFormValues {
  return {
    title: task.title,
    notes: task.notes ?? '',
    category: task.category,
    time: task.time,
    repeat: repeatOf(task) ?? 'none',
    reminderEnabled: hasPendingReminder(task),
    reminderMinutes: 15,
    reminderDirty: false,
  };
}

/**
 * Schedules the reminder the form asked for: at the task's time (on every
 * repeat), or a one-time nudge N minutes from now when the task has no time.
 */
async function remindersFor(values: TaskFormValues, task: RoutineTask): Promise<ReminderResult> {
  if (!values.reminderEnabled) return {};
  if (task.time) return scheduleTaskReminders(task);
  return scheduleReminderIn(task.title, values.reminderMinutes);
}

function playToggleHaptic(checked: boolean) {
  const feedback =
    Platform.OS === 'android'
      ? Haptics.performAndroidHapticsAsync(
          checked ? Haptics.AndroidHaptics.Toggle_On : Haptics.AndroidHaptics.Toggle_Off,
        )
      : Haptics.selectionAsync();
  feedback.catch(() => {});
}

// ═══ Styles ═══

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: colors.background,
  },
  flex: {
    flex: 1,
  },
  scrollContent: {
    padding: spacing.lg,
    gap: spacing.lg,
  },
  header: {
    marginBottom: 4,
  },
  kicker: {
    color: colors.secondary,
    textTransform: 'uppercase',
    letterSpacing: 1,
    fontFamily: 'Poppins_600SemiBold',
    fontSize: 14,
  },
  headerDate: {
    color: colors.mutedText,
    fontSize: 12,
    marginTop: 2,
    fontFamily: 'Poppins_400Regular',
  },
  card: {
    borderRadius: 28,
    backgroundColor: colors.cardElevated,
    borderWidth: 1,
    borderColor: colors.border,
    overflow: 'hidden',
  },
  section: {
    paddingHorizontal: 20,
    paddingVertical: 22,
  },
  divider: {
    height: 1,
    backgroundColor: 'rgba(255,255,255,0.06)',
  },
  todoHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  sectionTitle: {
    color: colors.text,
    fontSize: 22,
    fontFamily: 'Poppins_600SemiBold',
  },
  progressText: {
    color: colors.mutedText,
    fontSize: 12,
    fontFamily: 'Poppins_400Regular',
  },
  addButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    height: 38,
    paddingHorizontal: 14,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: colors.primary,
  },
  addButtonDisabled: {
    opacity: 0.45,
  },
  addText: {
    color: colors.primary,
    fontSize: 15,
    fontFamily: 'Poppins_400Regular',
  },
  list: {
    gap: 4,
  },
  emptyState: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    marginTop: 8,
    paddingVertical: 28,
    borderRadius: 16,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: 'rgba(255,255,255,0.08)',
  },
  emptyTitle: {
    color: colors.text,
    fontSize: 14,
    fontFamily: 'Poppins_600SemiBold',
  },
  emptyText: {
    color: colors.mutedText,
    fontSize: 12,
    fontFamily: 'Poppins_400Regular',
  },
  loadMore: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    marginTop: 16,
    paddingVertical: 6,
  },
  loadMoreText: {
    color: colors.primary,
    fontSize: 15,
    fontFamily: 'Poppins_400Regular',
    textDecorationLine: 'underline',
  },
});
