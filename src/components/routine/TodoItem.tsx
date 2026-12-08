import { Pressable, StyleSheet, View } from 'react-native';
import { Text } from 'react-native-paper';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import Animated, { FadeIn, FadeOut, LinearTransition } from 'react-native-reanimated';

import { colors } from '../../constants/theme';
import type { RoutineTask } from '../../types/models';
import { describeRepeat, getPeriod, hasPendingReminder } from './routineHelpers';

type Props = {
  task: RoutineTask;
  /** Done on the day being shown (repeating tasks are ticked per day). */
  done: boolean;
  expanded: boolean;
  onToggleExpand: () => void;
  onToggleComplete: () => void;
  onDetail: () => void;
};

const CHECKBOX_SIZE = 22;
const CHECKBOX_GAP = 14;

export function TodoItem({ task, done, expanded, onToggleExpand, onToggleComplete, onDetail }: Props) {
  const period = getPeriod(task.category);

  return (
    <Animated.View layout={LinearTransition.duration(220)} style={styles.item}>
      <View style={styles.topRow}>
        <Pressable
          onPress={onToggleComplete}
          hitSlop={10}
          accessibilityRole="checkbox"
          accessibilityState={{ checked: done }}
          accessibilityLabel={task.title}
        >
          {done ? (
            <LinearGradient
              colors={[colors.primary, colors.secondary]}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={[styles.checkbox, styles.checkboxChecked]}
            >
              <MaterialCommunityIcons name="check" size={15} color="#FFFFFF" />
            </LinearGradient>
          ) : (
            <View style={styles.checkbox} />
          )}
        </Pressable>

        <Pressable
          style={styles.titlePress}
          onPress={onToggleExpand}
          accessibilityRole="button"
          accessibilityState={{ expanded }}
          accessibilityHint={expanded ? 'Hides details' : 'Shows details'}
        >
          <Text
            style={[styles.title, done && styles.titleCompleted]}
            numberOfLines={expanded ? undefined : 1}
          >
            {task.title}
          </Text>
          <MaterialCommunityIcons
            name={expanded ? 'chevron-up' : 'chevron-down'}
            size={22}
            color={expanded ? colors.primary : colors.mutedText}
          />
        </Pressable>
      </View>

      <View style={styles.body}>
        {expanded && task.notes ? (
          <Animated.View entering={FadeIn.duration(180)} exiting={FadeOut.duration(120)} style={styles.notes}>
            {task.notes.split(/\n{2,}/).map((paragraph, index) => (
              <Text key={index} style={styles.notesText}>
                {paragraph.trim()}
              </Text>
            ))}
          </Animated.View>
        ) : null}

        <View style={styles.metaRow}>
          <View style={styles.metaLeft}>
            <View style={[styles.periodBadge, { backgroundColor: `${period.tint}26` }]}>
              <MaterialCommunityIcons name={period.icon} size={13} color={period.tint} />
            </View>
            <Text style={styles.metaText}>{period.label}</Text>
            {task.time ? (
              <>
                <View style={styles.bullet} />
                <Text style={styles.metaText}>{task.time}</Text>
              </>
            ) : null}
            {hasPendingReminder(task) ? (
              <MaterialCommunityIcons
                name="bell-ring-outline"
                size={14}
                color={colors.mutedText}
                accessibilityLabel="Reminder set"
              />
            ) : null}
            {describeRepeat(task) ? (
              <>
                <MaterialCommunityIcons name="repeat" size={14} color={colors.mutedText} />
                <Text style={styles.metaText} numberOfLines={1}>
                  {describeRepeat(task)}
                </Text>
              </>
            ) : null}
          </View>

          {expanded ? (
            <Animated.View entering={FadeIn.duration(180)} exiting={FadeOut.duration(120)}>
              <Pressable onPress={onDetail} hitSlop={8} accessibilityRole="button" accessibilityLabel={`Edit ${task.title}`}>
                <Text style={styles.detailLink}>Detail</Text>
              </Pressable>
            </Animated.View>
          ) : null}
        </View>
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  item: {
    paddingVertical: 12,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: CHECKBOX_GAP,
  },
  checkbox: {
    width: CHECKBOX_SIZE,
    height: CHECKBOX_SIZE,
    borderRadius: 6,
    borderWidth: 1.5,
    borderColor: 'rgba(255,255,255,0.22)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkboxChecked: {
    borderWidth: 0,
  },
  titlePress: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  title: {
    flex: 1,
    color: colors.text,
    fontSize: 15,
    lineHeight: 22,
    fontFamily: 'Poppins_600SemiBold',
  },
  titleCompleted: {
    color: colors.mutedText,
    textDecorationLine: 'line-through',
  },
  body: {
    marginLeft: CHECKBOX_SIZE + CHECKBOX_GAP,
  },
  notes: {
    marginTop: 10,
    paddingLeft: 12,
    borderLeftWidth: 1.5,
    borderLeftColor: 'rgba(255,255,255,0.14)',
    gap: 10,
  },
  notesText: {
    color: '#9CA3AF',
    fontSize: 13.5,
    lineHeight: 20,
    fontFamily: 'Poppins_400Regular',
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 10,
  },
  metaLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flexShrink: 1,
  },
  periodBadge: {
    width: 22,
    height: 22,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  metaText: {
    color: colors.mutedText,
    fontSize: 13,
    fontFamily: 'Poppins_400Regular',
  },
  bullet: {
    width: 4,
    height: 4,
    borderRadius: 2,
    backgroundColor: colors.mutedText,
  },
  detailLink: {
    color: colors.primary,
    fontSize: 14,
    fontFamily: 'Poppins_400Regular',
    textDecorationLine: 'underline',
  },
});
