import { useRef } from 'react';
import { PanResponder, Pressable, StyleSheet, View } from 'react-native';
import { Text } from 'react-native-paper';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';

import { colors } from '../../constants/theme';
import {
  WEEKDAYS_SHORT,
  buildCalendarWeeks,
  formatLongDate,
  formatMonthYear,
  isSameDay,
  toDateKey,
} from './routineHelpers';

type Props = {
  month: Date;
  selectedDate: Date;
  /** Date keys (YYYY-MM-DD) that have tasks; they get a small dot. */
  markedDates: Set<string>;
  onSelectDate: (date: Date) => void;
  onChangeMonth: (offset: number) => void;
  onTodayPress: () => void;
  onFocusPress: () => void;
};

export function MonthCalendar({
  month,
  selectedDate,
  markedDates,
  onSelectDate,
  onChangeMonth,
  onTodayPress,
  onFocusPress,
}: Props) {
  const weeks = buildCalendarWeeks(month);
  const today = new Date();

  // Swipe left/right on the grid to change month.
  const changeMonthRef = useRef(onChangeMonth);
  changeMonthRef.current = onChangeMonth;
  const panResponder = useRef(
    PanResponder.create({
      onMoveShouldSetPanResponder: (_, gs) => Math.abs(gs.dx) > 18 && Math.abs(gs.dx) > Math.abs(gs.dy),
      onPanResponderRelease: (_, gs) => {
        if (gs.dx < -40) changeMonthRef.current(1);
        else if (gs.dx > 40) changeMonthRef.current(-1);
      },
    }),
  ).current;

  return (
    <View>
      {/* Title + actions */}
      <View style={styles.header}>
        <Text style={styles.title}>Calendar</Text>
        <View style={styles.headerActions}>
          <Pressable
            onPress={onTodayPress}
            style={styles.iconButton}
            hitSlop={6}
            accessibilityRole="button"
            accessibilityLabel="Go to today"
          >
            <MaterialCommunityIcons name="calendar-today" size={21} color={colors.mutedText} />
          </Pressable>
          <Pressable
            onPress={onFocusPress}
            style={[styles.iconButton, styles.iconButtonFilled]}
            hitSlop={6}
            accessibilityRole="button"
            accessibilityLabel="Open focus timer"
          >
            <MaterialCommunityIcons name="timer-outline" size={21} color={colors.text} />
          </Pressable>
        </View>
      </View>

      {/* Weekday labels */}
      <View style={styles.row}>
        {WEEKDAYS_SHORT.map((label, index) => (
          <Text
            key={label}
            style={[styles.weekday, index === selectedDate.getDay() && styles.weekdayActive]}
          >
            {label}
          </Text>
        ))}
      </View>

      {/* Day grid */}
      <View {...panResponder.panHandlers} accessibilityLabel={formatMonthYear(month)}>
        {weeks.map((week) => (
          <View key={toDateKey(week[0])} style={styles.row}>
            {week.map((day) => {
              const inMonth = day.getMonth() === month.getMonth();
              const selected = isSameDay(day, selectedDate);
              const isToday = isSameDay(day, today);
              const marked = markedDates.has(toDateKey(day));

              return (
                <Pressable
                  key={toDateKey(day)}
                  style={styles.dayCell}
                  onPress={() => onSelectDate(day)}
                  accessibilityRole="button"
                  accessibilityLabel={formatLongDate(day)}
                  accessibilityState={{ selected }}
                >
                  {selected ? (
                    <LinearGradient
                      colors={[colors.primary, colors.secondary]}
                      start={{ x: 0, y: 0 }}
                      end={{ x: 1, y: 1 }}
                      style={styles.dayCircle}
                    >
                      <Text style={[styles.dayNumber, styles.dayNumberSelected]}>{day.getDate()}</Text>
                    </LinearGradient>
                  ) : (
                    <View style={styles.dayCircle}>
                      <Text
                        style={[
                          styles.dayNumber,
                          !inMonth && styles.dayNumberOutside,
                          isToday && styles.dayNumberToday,
                        ]}
                      >
                        {day.getDate()}
                      </Text>
                    </View>
                  )}
                  {marked && !selected ? <View style={styles.dot} /> : null}
                </Pressable>
              );
            })}
          </View>
        ))}
      </View>

      {/* Selected date + month navigation */}
      <View style={styles.footer}>
        <View style={styles.footerDate}>
          <View style={styles.liveDot} />
          <Text style={styles.footerText}>{formatLongDate(selectedDate)}</Text>
        </View>
        <View style={styles.headerActions}>
          <Pressable
            onPress={() => onChangeMonth(-1)}
            style={styles.arrowButton}
            hitSlop={6}
            accessibilityRole="button"
            accessibilityLabel="Previous month"
          >
            <MaterialCommunityIcons name="chevron-left" size={20} color={colors.mutedText} />
          </Pressable>
          <Pressable
            onPress={() => onChangeMonth(1)}
            style={styles.arrowButton}
            hitSlop={6}
            accessibilityRole="button"
            accessibilityLabel="Next month"
          >
            <MaterialCommunityIcons name="chevron-right" size={20} color={colors.mutedText} />
          </Pressable>
        </View>
      </View>
    </View>
  );
}

const DAY_SIZE = 40;

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 18,
  },
  title: {
    color: colors.text,
    fontSize: 22,
    fontFamily: 'Poppins_600SemiBold',
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  iconButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconButtonFilled: {
    backgroundColor: 'rgba(255,255,255,0.07)',
  },
  row: {
    flexDirection: 'row',
  },
  weekday: {
    flex: 1,
    textAlign: 'center',
    color: colors.mutedText,
    fontSize: 14,
    fontFamily: 'Poppins_400Regular',
    marginBottom: 8,
  },
  weekdayActive: {
    color: colors.text,
    fontFamily: 'Poppins_600SemiBold',
  },
  dayCell: {
    flex: 1,
    height: 47,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dayCircle: {
    width: DAY_SIZE,
    height: DAY_SIZE,
    borderRadius: DAY_SIZE / 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dayNumber: {
    color: colors.text,
    fontSize: 14,
    fontFamily: 'Poppins_600SemiBold',
    includeFontPadding: false,
  },
  dayNumberSelected: {
    fontFamily: 'Poppins_700Bold',
  },
  dayNumberOutside: {
    color: '#4B5563',
    fontFamily: 'Poppins_400Regular',
  },
  dayNumberToday: {
    color: colors.primary,
  },
  dot: {
    position: 'absolute',
    bottom: 3,
    width: 4,
    height: 4,
    borderRadius: 2,
    backgroundColor: colors.primary,
  },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 14,
  },
  footerDate: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    flexShrink: 1,
  },
  liveDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: colors.success,
  },
  footerText: {
    color: colors.text,
    fontSize: 15,
    fontFamily: 'Poppins_600SemiBold',
  },
  arrowButton: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255,255,255,0.07)',
  },
});
