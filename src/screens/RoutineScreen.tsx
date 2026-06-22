import { StyleSheet, View, Pressable, PanResponder, TextInput as RNTextInput, LayoutAnimation, UIManager, Platform, KeyboardAvoidingView, ScrollView } from 'react-native';
import { Text, Card } from 'react-native-paper';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useState, useRef, useEffect } from 'react';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Notifications from 'expo-notifications';

import { colors, spacing, radius } from '../constants/theme';
import { useRoutineStore } from '../store/useRoutineStore';
import type { RoutinePeriod, RoutineTask } from '../types/models';

// Configure notification handler
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

// Enable LayoutAnimation on Android
if (Platform.OS === 'android' && UIManager.setLayoutAnimationEnabledExperimental) {
  UIManager.setLayoutAnimationEnabledExperimental(true);
}

type ScheduleEntry = {
  id: string;
  title: string;
  time: string;
  notes: string;
  notificationId?: string;
  reminderEnabled: boolean;
};

// Preset reminder times for tasks (minutes from now)
const TASK_REMINDER_OPTIONS = [
  { label: '5 min', minutes: 5 },
  { label: '15 min', minutes: 15 },
  { label: '30 min', minutes: 30 },
  { label: '1 hr', minutes: 60 },
  { label: '2 hr', minutes: 120 },
];

const CATEGORIES: { key: RoutinePeriod; label: string; icon: string }[] = [
  { key: 'morning', label: 'Morning', icon: 'weather-sunny' },
  { key: 'afternoon', label: 'Afternoon', icon: 'weather-partly-cloudy' },
  { key: 'evening', label: 'Evening', icon: 'weather-night' },
];

export function RoutineScreen() {
  const tasks = useRoutineStore((s) => s.tasks);
  const addTask = useRoutineStore((s) => s.addTask);
  const updateTask = useRoutineStore((s) => s.updateTask);
  const toggleTask = useRoutineStore((s) => s.toggleTask);
  const deleteTask = useRoutineStore((s) => s.deleteTask);

  // Inline add state
  const [addingTask, setAddingTask] = useState(false);
  const [newTaskTitle, setNewTaskTitle] = useState('');
  const [newTaskCategory, setNewTaskCategory] = useState<RoutinePeriod>('morning');
  const [taskReminderEnabled, setTaskReminderEnabled] = useState(false);
  const [taskReminderMinutes, setTaskReminderMinutes] = useState(15);
  const taskInputRef = useRef<RNTextInput>(null);

  // Inline edit state
  const [editingTaskId, setEditingTaskId] = useState<string | null>(null);
  const [editingTaskTitle, setEditingTaskTitle] = useState('');
  const editInputRef = useRef<RNTextInput>(null);

  // Calendar state
  const [selectedDate, setSelectedDate] = useState<Date>(new Date());
  const [calendarMonth, setCalendarMonth] = useState(() => startOfMonth(new Date()));
  const [calendarOpen, setCalendarOpen] = useState(false);

  // Schedule state
  const [scheduleByDate, setScheduleByDate] = useState<Record<string, ScheduleEntry[]>>({});
  const [addingSchedule, setAddingSchedule] = useState(false);
  const [scheduleTitle, setScheduleTitle] = useState('');
  const [scheduleTime, setScheduleTime] = useState('');
  const [scheduleNotes, setScheduleNotes] = useState('');
  const [scheduleReminderEnabled, setScheduleReminderEnabled] = useState(false);
  const scheduleInputRef = useRef<RNTextInput>(null);

  // Notification permission
  useEffect(() => {
    (async () => {
      const { status } = await Notifications.getPermissionsAsync();
      if (status !== 'granted') {
        await Notifications.requestPermissionsAsync();
      }
    })();
  }, []);

  const activeDateKey = toDateKey(selectedDate);
  const monthDays = buildMonthDays(calendarMonth);
  const scheduleItems = scheduleByDate[activeDateKey] ?? [];

  // Calendar swipe
  const calendarPanResponder = PanResponder.create({
    onMoveShouldSetPanResponder: (_, gs) =>
      calendarOpen && Math.abs(gs.dx) > 18 && Math.abs(gs.dx) > Math.abs(gs.dy),
    onPanResponderRelease: (_, gs) => {
      if (!calendarOpen) return;
      if (gs.dx < -40) shiftMonth(1);
      else if (gs.dx > 40) shiftMonth(-1);
    },
  });

  function shiftMonth(offset: number) {
    const next = new Date(calendarMonth.getFullYear(), calendarMonth.getMonth() + offset, 1);
    setCalendarMonth(next);
    const lastDay = new Date(next.getFullYear(), next.getMonth() + 1, 0).getDate();
    const day = Math.min(selectedDate.getDate(), lastDay);
    setSelectedDate(new Date(next.getFullYear(), next.getMonth(), day));
  }

  // --- Task actions ---
  function startAddTask() {
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    setAddingTask(true);
    setNewTaskTitle('');
    setNewTaskCategory('morning');
    setTaskReminderEnabled(false);
    setTaskReminderMinutes(15);
    setTimeout(() => {
      taskInputRef.current?.focus();
      scrollViewRef.current?.scrollToEnd({ animated: true });
    }, 150);
  }

  async function confirmAddTask() {
    if (!newTaskTitle.trim()) {
      cancelAddTask();
      return;
    }
    const task: RoutineTask = {
      id: `task-${Date.now()}`,
      title: newTaskTitle.trim(),
      category: newTaskCategory,
      completed: false,
      time: '',
      recurringDaily: false,
    };
    addTask(task);

    // Schedule notification if reminder is enabled
    if (taskReminderEnabled) {
      await scheduleTaskNotification(newTaskTitle.trim(), taskReminderMinutes);
    }

    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    setAddingTask(false);
    setNewTaskTitle('');
  }

  function cancelAddTask() {
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    setAddingTask(false);
    setNewTaskTitle('');
  }

  function startEditTask(id: string, title: string) {
    setEditingTaskId(id);
    setEditingTaskTitle(title);
    setTimeout(() => editInputRef.current?.focus(), 100);
  }

  function confirmEditTask() {
    if (editingTaskId && editingTaskTitle.trim()) {
      updateTask(editingTaskId, { title: editingTaskTitle.trim() });
    }
    setEditingTaskId(null);
    setEditingTaskTitle('');
  }

  function cancelEditTask() {
    setEditingTaskId(null);
    setEditingTaskTitle('');
  }

  // --- Schedule actions ---
  function startAddSchedule() {
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    setAddingSchedule(true);
    setScheduleTitle('');
    setScheduleTime('');
    setScheduleNotes('');
    setScheduleReminderEnabled(false);
    setTimeout(() => {
      scheduleInputRef.current?.focus();
      scrollViewRef.current?.scrollToEnd({ animated: true });
    }, 150);
  }

  async function confirmAddSchedule() {
    if (!scheduleTitle.trim()) {
      cancelAddSchedule();
      return;
    }

    let notificationId: string | undefined;

    // Schedule notification if reminder is enabled and time is provided
    if (scheduleReminderEnabled && scheduleTime.trim()) {
      notificationId = await scheduleTimeNotification(
        scheduleTitle.trim(),
        scheduleTime.trim(),
        selectedDate
      );
    }

    const entry: ScheduleEntry = {
      id: `schedule-${Date.now()}`,
      title: scheduleTitle.trim(),
      time: scheduleTime.trim(),
      notes: scheduleNotes.trim(),
      notificationId,
      reminderEnabled: scheduleReminderEnabled,
    };
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    setScheduleByDate((cur) => ({
      ...cur,
      [activeDateKey]: [...(cur[activeDateKey] ?? []), entry],
    }));
    setAddingSchedule(false);
    setScheduleTitle('');
    setScheduleTime('');
    setScheduleNotes('');
  }

  function cancelAddSchedule() {
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    setAddingSchedule(false);
  }

  async function deleteScheduleEntry(entryId: string) {
    // Cancel notification if one was scheduled
    const entries = scheduleByDate[activeDateKey] ?? [];
    const entry = entries.find((e) => e.id === entryId);
    if (entry?.notificationId) {
      await Notifications.cancelScheduledNotificationAsync(entry.notificationId);
    }

    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    setScheduleByDate((cur) => ({
      ...cur,
      [activeDateKey]: (cur[activeDateKey] ?? []).filter((e) => e.id !== entryId),
    }));
  }

  function hasScheduleForDate(date: Date): boolean {
    const key = toDateKey(date);
    return (scheduleByDate[key]?.length ?? 0) > 0;
  }

  // --- Notification helpers ---
  async function scheduleTaskNotification(title: string, minutesFromNow: number) {
    try {
      await Notifications.scheduleNotificationAsync({
        content: {
          title: '📋 Task Reminder',
          body: title,
          sound: true,
        },
        trigger: {
          type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL,
          seconds: minutesFromNow * 60,
        },
      });
    } catch (e) {
      // Silently fail — notification permissions may not be granted
    }
  }

  async function scheduleTimeNotification(
    title: string,
    timeStr: string,
    date: Date
  ): Promise<string | undefined> {
    try {
      const parsed = parseTimeString(timeStr);
      if (!parsed) return undefined;

      const triggerDate = new Date(
        date.getFullYear(),
        date.getMonth(),
        date.getDate(),
        parsed.hours,
        parsed.minutes
      );

      // Only schedule if the time is in the future
      if (triggerDate.getTime() <= Date.now()) return undefined;

      const id = await Notifications.scheduleNotificationAsync({
        content: {
          title: '🗓️ Schedule Reminder',
          body: title,
          sound: true,
        },
        trigger: {
          type: Notifications.SchedulableTriggerInputTypes.DATE,
          date: triggerDate,
        },
      });
      return id;
    } catch (e) {
      return undefined;
    }
  }

  // Scroll ref for keyboard handling
  const scrollViewRef = useRef<ScrollView>(null);
  const insets = useSafeAreaInsets();

  // --- Render ---
  return (
    <SafeAreaView style={styles.safeArea}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        keyboardVerticalOffset={Platform.OS === 'ios' ? 0 : 0}
      >
        <ScrollView
          ref={scrollViewRef}
          contentContainerStyle={[styles.scrollContent, { paddingBottom: 80 + insets.bottom }]}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="interactive"
        >
      {/* Header */}
      <View style={styles.header}>
        <View>
          <Text variant="labelLarge" style={styles.heroKicker}>Routine</Text>
          <Text style={styles.headerDate}>
            {new Date().toLocaleDateString([], { weekday: 'long', month: 'long', day: 'numeric' })}
          </Text>
        </View>
      </View>

      {/* ═══ TO-DO SECTION ═══ */}
      <Card style={styles.card} mode="outlined">
        <View style={styles.sectionHeader}>
          <View style={styles.sectionTitleRow}>
            <MaterialCommunityIcons name="checkbox-marked-circle-outline" size={18} color={colors.primary} />
            <Text variant="titleMedium" style={styles.cardTitle}>To-Do</Text>
          </View>
          <Pressable style={styles.addButton} onPress={startAddTask}>
            <MaterialCommunityIcons name="plus" size={18} color={colors.primary} />
          </Pressable>
        </View>

        {/* Task List */}
        <View style={styles.listWrap}>
          {tasks.map((item) => (
            <View key={item.id} style={styles.taskRow}>
              {editingTaskId === item.id ? (
                /* Inline edit mode */
                <View style={styles.inlineEditRow}>
                  <RNTextInput
                    ref={editInputRef}
                    style={styles.inlineInput}
                    value={editingTaskTitle}
                    onChangeText={setEditingTaskTitle}
                    onSubmitEditing={confirmEditTask}
                    onBlur={confirmEditTask}
                    placeholder="Task title..."
                    placeholderTextColor={colors.mutedText}
                    returnKeyType="done"
                  />
                  <Pressable onPress={cancelEditTask} style={styles.inlineAction}>
                    <MaterialCommunityIcons name="close" size={16} color={colors.mutedText} />
                  </Pressable>
                </View>
              ) : (
                /* Normal display mode */
                <>
                  <Pressable
                    onPress={() => toggleTask(item.id)}
                    style={styles.checkboxWrap}
                    hitSlop={8}
                  >
                    <View style={[styles.checkbox, item.completed && styles.checkboxChecked]}>
                      {item.completed && (
                        <MaterialCommunityIcons name="check" size={12} color="#fff" />
                      )}
                    </View>
                  </Pressable>
                  <Pressable
                    style={styles.taskContent}
                    onPress={() => startEditTask(item.id, item.title)}
                  >
                    <Text
                      style={[styles.taskTitle, item.completed && styles.taskCompleted]}
                      numberOfLines={1}
                    >
                      {item.title}
                    </Text>
                    {item.category ? (
                      <View style={styles.categoryChip}>
                        <MaterialCommunityIcons
                          name={CATEGORIES.find((c) => c.key === item.category)?.icon as any ?? 'circle'}
                          size={10}
                          color={colors.mutedText}
                        />
                        <Text style={styles.categoryText}>
                          {CATEGORIES.find((c) => c.key === item.category)?.label}
                        </Text>
                      </View>
                    ) : null}
                  </Pressable>
                  <Pressable
                    onPress={() => deleteTask(item.id)}
                    style={styles.deleteBtn}
                    hitSlop={6}
                  >
                    <MaterialCommunityIcons name="trash-can-outline" size={16} color={colors.mutedText} />
                  </Pressable>
                </>
              )}
            </View>
          ))}

          {/* Inline Add Task */}
          {addingTask && (
            <View style={styles.inlineAddWrap}>
              <RNTextInput
                ref={taskInputRef}
                style={styles.inlineInput}
                value={newTaskTitle}
                onChangeText={setNewTaskTitle}
                onSubmitEditing={confirmAddTask}
                placeholder="What do you need to do?"
                placeholderTextColor={colors.mutedText}
                returnKeyType="done"
              />
              {/* Category picker row */}
              <View style={styles.categoryRow}>
                {CATEGORIES.map((cat) => (
                  <Pressable
                    key={cat.key}
                    style={[
                      styles.categoryOption,
                      newTaskCategory === cat.key && styles.categoryOptionActive,
                    ]}
                    onPress={() => setNewTaskCategory(cat.key)}
                  >
                    <MaterialCommunityIcons
                      name={cat.icon as any}
                      size={14}
                      color={newTaskCategory === cat.key ? colors.primary : colors.mutedText}
                    />
                    <Text
                      style={[
                        styles.categoryOptionText,
                        newTaskCategory === cat.key && styles.categoryOptionTextActive,
                      ]}
                    >
                      {cat.label}
                    </Text>
                  </Pressable>
                ))}
              </View>
              {/* Reminder toggle */}
              <View style={styles.reminderSection}>
                <Pressable
                  style={[styles.reminderToggle, taskReminderEnabled && styles.reminderToggleActive]}
                  onPress={() => setTaskReminderEnabled((v) => !v)}
                >
                  <MaterialCommunityIcons
                    name={taskReminderEnabled ? 'bell-ring' : 'bell-outline'}
                    size={16}
                    color={taskReminderEnabled ? colors.warning : colors.mutedText}
                  />
                  <Text style={[styles.reminderToggleText, taskReminderEnabled && styles.reminderToggleTextActive]}>
                    Remind me
                  </Text>
                </Pressable>
                {taskReminderEnabled && (
                  <View style={styles.reminderOptions}>
                    {TASK_REMINDER_OPTIONS.map((opt) => (
                      <Pressable
                        key={opt.minutes}
                        style={[
                          styles.reminderChip,
                          taskReminderMinutes === opt.minutes && styles.reminderChipActive,
                        ]}
                        onPress={() => setTaskReminderMinutes(opt.minutes)}
                      >
                        <Text style={[
                          styles.reminderChipText,
                          taskReminderMinutes === opt.minutes && styles.reminderChipTextActive,
                        ]}>
                          {opt.label}
                        </Text>
                      </Pressable>
                    ))}
                  </View>
                )}
              </View>
              <View style={styles.inlineActions}>
                <Pressable onPress={cancelAddTask} style={styles.inlineCancelBtn}>
                  <Text style={styles.inlineCancelText}>Cancel</Text>
                </Pressable>
                <Pressable onPress={confirmAddTask} style={styles.inlineConfirmBtn}>
                  <MaterialCommunityIcons name="check" size={16} color="#fff" />
                  <Text style={styles.inlineConfirmText}>Add</Text>
                </Pressable>
              </View>
            </View>
          )}

          {/* Empty state */}
          {tasks.length === 0 && !addingTask && (
            <Pressable style={styles.emptyState} onPress={startAddTask}>
              <MaterialCommunityIcons name="plus-circle-outline" size={24} color={colors.mutedText} />
              <Text style={styles.emptyText}>Tap to add your first task</Text>
            </Pressable>
          )}
        </View>
      </Card>

      {/* ═══ CALENDAR SECTION ═══ */}
      <Card style={styles.card} mode="outlined">
        <Pressable
          style={styles.sectionHeader}
          onPress={() => {
            LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
            setCalendarOpen((v) => !v);
          }}
        >
          <View style={styles.sectionTitleRow}>
            <MaterialCommunityIcons name="calendar-month" size={18} color={colors.secondary} />
            <Text variant="titleMedium" style={styles.cardTitle}>Calendar</Text>
          </View>
          <View style={styles.calendarHeaderRight}>
            <View style={styles.datePill}>
              <Text style={styles.datePillText}>
                {selectedDate.toLocaleDateString([], { month: 'short', day: 'numeric' })}
              </Text>
            </View>
            <MaterialCommunityIcons
              name={calendarOpen ? 'chevron-up' : 'chevron-down'}
              size={18}
              color={colors.mutedText}
            />
          </View>
        </Pressable>

        {calendarOpen && (
          <View style={styles.calendarBody} {...calendarPanResponder.panHandlers}>
            {/* Month/year nav */}
            <View style={styles.calendarNav}>
              <Pressable onPress={() => shiftMonth(-1)} hitSlop={10}>
                <MaterialCommunityIcons name="chevron-left" size={22} color={colors.text} />
              </Pressable>
              <Text style={styles.calendarMonthLabel}>
                {formatMonthLabel(calendarMonth.getMonth())} {calendarMonth.getFullYear()}
              </Text>
              <Pressable onPress={() => shiftMonth(1)} hitSlop={10}>
                <MaterialCommunityIcons name="chevron-right" size={22} color={colors.text} />
              </Pressable>
            </View>

            {/* Weekday headers */}
            <View style={styles.weekRow}>
              {['S', 'M', 'T', 'W', 'T', 'F', 'S'].map((d, i) => (
                <Text key={`${d}-${i}`} style={styles.weekdayLabel}>{d}</Text>
              ))}
            </View>

            {/* Day grid */}
            <View style={styles.calendarGrid}>
              {monthDays.map((day, idx) => {
                const isSelected = day && isSameDay(day, selectedDate);
                const isToday = day && isSameDay(day, new Date());
                const hasEvents = day && hasScheduleForDate(day);

                return (
                  <Pressable
                    key={day ? day.toISOString() : `blank-${idx}`}
                    style={[
                      styles.dayCell,
                      isSelected && styles.dayCellSelected,
                      isToday && !isSelected && styles.dayCellToday,
                    ]}
                    onPress={() => day && setSelectedDate(day)}
                    disabled={!day}
                  >
                    {day ? (
                      <>
                        <Text style={[
                          styles.dayNumber,
                          isSelected && styles.dayNumberSelected,
                          isToday && !isSelected && styles.dayNumberToday,
                        ]}>
                          {day.getDate()}
                        </Text>
                        {hasEvents && (
                          <View style={[styles.dayDot, isSelected && styles.dayDotSelected]} />
                        )}
                      </>
                    ) : null}
                  </Pressable>
                );
              })}
            </View>
          </View>
        )}
      </Card>

      {/* ═══ SCHEDULE SECTION ═══ */}
      <Card style={styles.card} mode="outlined">
        <View style={styles.sectionHeader}>
          <View>
            <View style={styles.sectionTitleRow}>
              <MaterialCommunityIcons name="clock-outline" size={18} color={colors.success} />
              <Text variant="titleMedium" style={styles.cardTitle}>Schedule</Text>
            </View>
            <Text style={styles.sectionSubtitle}>
              {selectedDate.toLocaleDateString([], { weekday: 'long', month: 'short', day: 'numeric' })}
            </Text>
          </View>
          <View style={styles.scheduleHeaderRight}>
            {scheduleItems.length > 0 && (
              <View style={styles.countPill}>
                <Text style={styles.countPillText}>{scheduleItems.length}</Text>
              </View>
            )}
            <Pressable style={styles.addButton} onPress={startAddSchedule}>
              <MaterialCommunityIcons name="plus" size={18} color={colors.success} />
            </Pressable>
          </View>
        </View>

        <View style={styles.scheduleList}>
          {scheduleItems.map((item) => (
            <View key={item.id} style={styles.scheduleItem}>
              <View style={styles.scheduleTimeBadge}>
                <Text style={styles.scheduleTimeText}>{item.time || '—'}</Text>
              </View>
              <View style={styles.scheduleBody}>
                <View style={styles.scheduleTitleRow}>
                  <Text style={styles.scheduleTitle}>{item.title}</Text>
                  {item.reminderEnabled && (
                    <MaterialCommunityIcons name="bell-ring" size={12} color={colors.warning} />
                  )}
                </View>
                {item.notes ? (
                  <Text style={styles.scheduleNotes} numberOfLines={1}>{item.notes}</Text>
                ) : null}
              </View>
              <Pressable
                onPress={() => deleteScheduleEntry(item.id)}
                style={styles.deleteBtn}
                hitSlop={6}
              >
                <MaterialCommunityIcons name="close-circle-outline" size={16} color={colors.mutedText} />
              </Pressable>
            </View>
          ))}

          {/* Inline Add Schedule */}
          {addingSchedule && (
            <View style={styles.inlineScheduleForm}>
              <RNTextInput
                ref={scheduleInputRef}
                style={styles.inlineInput}
                value={scheduleTitle}
                onChangeText={setScheduleTitle}
                placeholder="What's scheduled?"
                placeholderTextColor={colors.mutedText}
                returnKeyType="next"
              />
              <View style={styles.scheduleFormRow}>
                <View style={styles.scheduleTimeInput}>
                  <MaterialCommunityIcons name="clock-outline" size={14} color={colors.mutedText} />
                  <RNTextInput
                    style={styles.inlineInputSmall}
                    value={scheduleTime}
                    onChangeText={setScheduleTime}
                    placeholder="Time (e.g. 9:00 AM)"
                    placeholderTextColor={colors.mutedText}
                  />
                </View>
              </View>
              <RNTextInput
                style={[styles.inlineInput, styles.notesInput]}
                value={scheduleNotes}
                onChangeText={setScheduleNotes}
                placeholder="Notes (optional)"
                placeholderTextColor={colors.mutedText}
                multiline
              />
              {/* Reminder toggle */}
              <Pressable
                style={[styles.reminderToggle, scheduleReminderEnabled && styles.reminderToggleActive]}
                onPress={() => setScheduleReminderEnabled((v) => !v)}
              >
                <MaterialCommunityIcons
                  name={scheduleReminderEnabled ? 'bell-ring' : 'bell-outline'}
                  size={16}
                  color={scheduleReminderEnabled ? colors.warning : colors.mutedText}
                />
                <Text style={[styles.reminderToggleText, scheduleReminderEnabled && styles.reminderToggleTextActive]}>
                  {scheduleReminderEnabled ? 'Reminder at scheduled time' : 'Set reminder'}
                </Text>
              </Pressable>
              <View style={styles.inlineActions}>
                <Pressable onPress={cancelAddSchedule} style={styles.inlineCancelBtn}>
                  <Text style={styles.inlineCancelText}>Cancel</Text>
                </Pressable>
                <Pressable onPress={confirmAddSchedule} style={styles.inlineConfirmBtn}>
                  <MaterialCommunityIcons name="check" size={16} color="#fff" />
                  <Text style={styles.inlineConfirmText}>Save</Text>
                </Pressable>
              </View>
            </View>
          )}

          {/* Empty state */}
          {scheduleItems.length === 0 && !addingSchedule && (
            <Pressable style={styles.emptyState} onPress={startAddSchedule}>
              <MaterialCommunityIcons name="calendar-plus" size={24} color={colors.mutedText} />
              <Text style={styles.emptyText}>Tap to schedule something</Text>
            </Pressable>
          )}
        </View>
      </Card>

      <View style={styles.bottomSpacer} />
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

// ═══ Helper Functions ═══

function buildMonthDays(ref: Date): Array<Date | null> {
  const year = ref.getFullYear();
  const month = ref.getMonth();
  const firstDay = new Date(year, month, 1).getDay();
  const total = new Date(year, month + 1, 0).getDate();
  const days: Array<Date | null> = [];
  for (let i = 0; i < firstDay; i++) days.push(null);
  for (let d = 1; d <= total; d++) days.push(new Date(year, month, d));
  return days;
}

function startOfMonth(date: Date) {
  return new Date(date.getFullYear(), date.getMonth(), 1);
}

function toDateKey(date: Date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

function formatMonthLabel(monthIndex: number) {
  const names = ['January','February','March','April','May','June','July','August','September','October','November','December'];
  return names[monthIndex];
}

function isSameDay(a: Date, b: Date) {
  return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
}

/** Parse time strings like "9:00 AM", "14:30", "2:00 PM" into hours/minutes */
function parseTimeString(timeStr: string): { hours: number; minutes: number } | null {
  // Try "HH:MM AM/PM" format
  const ampm = timeStr.match(/^(\d{1,2}):(\d{2})\s*(AM|PM|am|pm)$/);
  if (ampm) {
    let hours = parseInt(ampm[1], 10);
    const minutes = parseInt(ampm[2], 10);
    const period = ampm[3].toUpperCase();
    if (period === 'PM' && hours !== 12) hours += 12;
    if (period === 'AM' && hours === 12) hours = 0;
    return { hours, minutes };
  }

  // Try 24h "HH:MM" format
  const h24 = timeStr.match(/^(\d{1,2}):(\d{2})$/);
  if (h24) {
    const hours = parseInt(h24[1], 10);
    const minutes = parseInt(h24[2], 10);
    if (hours >= 0 && hours < 24 && minutes >= 0 && minutes < 60) {
      return { hours, minutes };
    }
  }

  return null;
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
  heroKicker: {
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
  },
  card: {
    marginBottom: 0,
    borderRadius: radius.sm,
    overflow: 'hidden',
    borderColor: colors.border,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm + 2,
  },
  sectionTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  cardTitle: {
    fontWeight: '700',
    color: colors.text,
    fontSize: 15,
  },
  sectionSubtitle: {
    color: colors.mutedText,
    fontSize: 11,
    marginTop: 2,
    marginLeft: 26,
  },
  addButton: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255,255,255,0.04)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.06)',
  },
  // Task styles
  listWrap: {
    paddingHorizontal: spacing.md,
    paddingBottom: spacing.md,
    gap: 2,
  },
  taskRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 8,
    paddingHorizontal: 8,
    borderRadius: 10,
    marginBottom: 2,
  },
  checkboxWrap: {
    marginRight: 10,
  },
  checkbox: {
    width: 22,
    height: 22,
    borderRadius: 6,
    borderWidth: 2,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkboxChecked: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  taskContent: {
    flex: 1,
    gap: 2,
  },
  taskTitle: {
    color: colors.text,
    fontSize: 14,
    lineHeight: 20,
  },
  taskCompleted: {
    textDecorationLine: 'line-through',
    color: colors.mutedText,
  },
  categoryChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  categoryText: {
    color: colors.mutedText,
    fontSize: 10,
  },
  deleteBtn: {
    width: 28,
    height: 28,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  // Inline edit
  inlineEditRow: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  inlineInput: {
    flex: 1,
    backgroundColor: 'rgba(255,255,255,0.04)',
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    color: colors.text,
    fontSize: 14,
  },
  inlineInputSmall: {
    flex: 1,
    color: colors.text,
    fontSize: 13,
    paddingVertical: 0,
    paddingHorizontal: 6,
  },
  inlineAction: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  inlineAddWrap: {
    marginTop: 8,
    padding: 12,
    borderRadius: 12,
    backgroundColor: 'rgba(255,255,255,0.02)',
    borderWidth: 1,
    borderColor: colors.border,
    gap: 10,
  },
  categoryRow: {
    flexDirection: 'row',
    gap: 8,
  },
  categoryOption: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 20,
    backgroundColor: 'rgba(255,255,255,0.03)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.06)',
  },
  categoryOptionActive: {
    backgroundColor: 'rgba(6,182,212,0.1)',
    borderColor: 'rgba(6,182,212,0.3)',
  },
  categoryOptionText: {
    color: colors.mutedText,
    fontSize: 11,
    fontWeight: '600',
  },
  categoryOptionTextActive: {
    color: colors.primary,
  },
  inlineActions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 10,
  },
  inlineCancelBtn: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 8,
  },
  inlineCancelText: {
    color: colors.mutedText,
    fontSize: 13,
    fontWeight: '600',
  },
  inlineConfirmBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 8,
    backgroundColor: colors.primary,
  },
  inlineConfirmText: {
    color: '#fff',
    fontSize: 13,
    fontWeight: '700',
  },

  // Calendar styles
  calendarHeaderRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  datePill: {
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 5,
    backgroundColor: 'rgba(255,255,255,0.04)',
  },
  datePillText: {
    color: colors.text,
    fontSize: 11,
    fontWeight: '600',
  },
  calendarBody: {
    paddingBottom: spacing.sm,
  },
  calendarNav: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.md,
    paddingVertical: 6,
  },
  calendarMonthLabel: {
    color: colors.text,
    fontSize: 14,
    fontWeight: '700',
  },
  weekRow: {
    flexDirection: 'row',
    paddingHorizontal: spacing.sm,
    marginBottom: 4,
  },
  weekdayLabel: {
    width: '14.28%',
    textAlign: 'center',
    color: colors.mutedText,
    fontSize: 10,
    fontWeight: '700',
  },
  calendarGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    paddingHorizontal: spacing.sm,
  },
  dayCell: {
    width: '14.28%',
    aspectRatio: 1,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 12,
  },
  dayCellSelected: {
    backgroundColor: 'rgba(6,182,212,0.15)',
    borderWidth: 1,
    borderColor: 'rgba(6,182,212,0.4)',
  },
  dayCellToday: {
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.15)',
  },
  dayNumber: {
    color: colors.text,
    fontSize: 12,
    fontWeight: '600',
  },
  dayNumberSelected: {
    color: colors.primary,
    fontWeight: '700',
  },
  dayNumberToday: {
    color: colors.secondary,
  },
  dayDot: {
    width: 4,
    height: 4,
    borderRadius: 2,
    marginTop: 2,
    backgroundColor: colors.success,
  },
  dayDotSelected: {
    backgroundColor: colors.primary,
  },
  // Schedule styles
  scheduleHeaderRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  countPill: {
    width: 22,
    height: 22,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(34,197,94,0.15)',
  },
  countPillText: {
    color: colors.success,
    fontSize: 11,
    fontWeight: '700',
  },
  scheduleList: {
    paddingHorizontal: spacing.md,
    paddingBottom: spacing.md,
    gap: 8,
  },
  scheduleItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 10,
    borderRadius: 10,
    backgroundColor: 'rgba(255,255,255,0.02)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.04)',
  },
  scheduleTimeBadge: {
    width: 56,
    paddingVertical: 4,
    borderRadius: 6,
    backgroundColor: 'rgba(6,182,212,0.08)',
    alignItems: 'center',
  },
  scheduleTimeText: {
    color: colors.primary,
    fontSize: 11,
    fontWeight: '700',
  },
  scheduleBody: {
    flex: 1,
    gap: 1,
  },
  scheduleTitle: {
    color: colors.text,
    fontSize: 13,
    fontWeight: '600',
  },
  scheduleTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  scheduleNotes: {
    color: colors.mutedText,
    fontSize: 11,
  },
  // Inline schedule form
  inlineScheduleForm: {
    padding: 12,
    borderRadius: 12,
    backgroundColor: 'rgba(255,255,255,0.02)',
    borderWidth: 1,
    borderColor: colors.border,
    gap: 10,
  },
  scheduleFormRow: {
    flexDirection: 'row',
    gap: 8,
  },
  scheduleTimeInput: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(255,255,255,0.04)',
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  notesInput: {
    minHeight: 50,
    textAlignVertical: 'top',
  },

  // Reminder styles
  reminderSection: {
    gap: 8,
  },
  reminderToggle: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
    backgroundColor: 'rgba(255,255,255,0.03)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.06)',
    alignSelf: 'flex-start',
  },
  reminderToggleActive: {
    backgroundColor: 'rgba(245,158,11,0.08)',
    borderColor: 'rgba(245,158,11,0.25)',
  },
  reminderToggleText: {
    color: colors.mutedText,
    fontSize: 12,
    fontWeight: '600',
  },
  reminderToggleTextActive: {
    color: colors.warning,
  },
  reminderOptions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  reminderChip: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 14,
    backgroundColor: 'rgba(255,255,255,0.04)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.06)',
  },
  reminderChipActive: {
    backgroundColor: 'rgba(245,158,11,0.12)',
    borderColor: 'rgba(245,158,11,0.3)',
  },
  reminderChipText: {
    color: colors.mutedText,
    fontSize: 11,
    fontWeight: '600',
  },
  reminderChipTextActive: {
    color: colors.warning,
  },

  // Empty / utility
  emptyState: {
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.lg,
    gap: 8,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.04)',
    borderStyle: 'dashed',
  },
  emptyText: {
    color: colors.mutedText,
    fontSize: 12,
  },
  bottomSpacer: {
    height: 80,
  },
});
