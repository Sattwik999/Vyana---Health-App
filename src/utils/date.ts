/**
 * The calendar day on this phone as YYYY-MM-DD. Use this for every daily record:
 * `toISOString()` gives the UTC day, which in India is still "yesterday" until 5:30 AM.
 */
export const toLocalDateKey = (date: Date = new Date()): string =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;

export const formatCompactDate = (date: Date): string =>
  new Intl.DateTimeFormat('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  }).format(date);

export const formatTime = (value: string): string => {
  if (!value.includes(':')) {
    return value;
  }

  const [hoursText, minutesText] = value.split(':');
  const hours = Number(hoursText);
  const minutes = Number(minutesText);
  const suffix = hours >= 12 ? 'PM' : 'AM';
  const normalizedHours = hours % 12 || 12;

  return `${normalizedHours}:${minutes.toString().padStart(2, '0')} ${suffix}`;
};

export const getGreeting = (): string => {
  const hour = new Date().getHours();

  if (hour < 12) {
    return 'Good morning';
  }

  if (hour < 18) {
    return 'Good afternoon';
  }

  return 'Good evening';
};

export const toPercent = (value: number, goal: number): number => {
  if (goal <= 0) {
    return 0;
  }

  return Math.min(1, value / goal);
};
