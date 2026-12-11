import { toLocalDateKey } from '../../utils/date';
import { parseDateKey, parseTimeString } from '../../utils/routineSchedule';

/**
 * What every chat tool shares: its shape, and checks for the arguments the AI model sends.
 * A bad argument throws ToolInputError, whose message goes back so the model can correct itself.
 */

export type AgentActionRecord = {
  /** What the chat shows, e.g. 'Added "Drink water" · Tomorrow, 4:00 PM'. */
  summary: string;
  /** Reverses exactly this change. */
  undo: () => Promise<void>;
};

export type ToolResult = {
  /** Sent back to the model as JSON. */
  output: unknown;
  /** Present when the tool changed something. */
  action?: AgentActionRecord;
};

export type AgentTool = {
  name: string;
  description: string;
  /** JSON Schema for the arguments. Keep descriptions short: they are sent on every request. */
  parameters: Record<string, unknown>;
  /** Whether the tool changes data (counted against the per-message limit). */
  changesData: boolean;
  run: (args: Record<string, unknown>) => Promise<ToolResult>;
};

/** A problem with the model's arguments; the message goes back so it can correct itself. */
export class ToolInputError extends Error {}

export const today = () => toLocalDateKey();

export function text(args: Record<string, unknown>, key: string, max: number, required = false) {
  const value = args[key];
  if (value === undefined || value === null || value === '') {
    if (required) throw new ToolInputError(`"${key}" is required.`);
    return undefined;
  }
  if (typeof value !== 'string') throw new ToolInputError(`"${key}" must be text.`);
  const trimmed = value.trim();
  if (required && !trimmed) throw new ToolInputError(`"${key}" is required.`);
  if (trimmed.length > max) throw new ToolInputError(`"${key}" must be at most ${max} characters.`);
  return trimmed || undefined;
}

export function number(args: Record<string, unknown>, key: string, min: number, max: number, required = false) {
  const value = args[key];
  if (value === undefined || value === null || value === '') {
    if (required) throw new ToolInputError(`"${key}" is required.`);
    return undefined;
  }
  const n = typeof value === 'string' ? Number(value) : value;
  if (typeof n !== 'number' || !Number.isFinite(n)) throw new ToolInputError(`"${key}" must be a number.`);
  if (n < min || n > max) throw new ToolInputError(`"${key}" must be between ${min} and ${max}.`);
  return n;
}

export function bool(args: Record<string, unknown>, key: string) {
  const value = args[key];
  if (value === undefined || value === null) return undefined;
  if (typeof value !== 'boolean') throw new ToolInputError(`"${key}" must be true or false.`);
  return value;
}

export function choice<T extends string>(args: Record<string, unknown>, key: string, options: readonly T[]) {
  const value = args[key];
  if (value === undefined || value === null || value === '') return undefined;
  if (typeof value !== 'string' || !options.includes(value as T)) {
    throw new ToolInputError(`"${key}" must be one of: ${options.join(', ')}.`);
  }
  return value as T;
}

/** YYYY-MM-DD that is a real day within a year of today. */
export function date(args: Record<string, unknown>, key: string) {
  const value = text(args, key, 10);
  if (!value) return undefined;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value) || toLocalDateKey(parseDateKey(value)) !== value) {
    throw new ToolInputError(`"${key}" must be a real date as YYYY-MM-DD.`);
  }
  const days = (parseDateKey(value).getTime() - parseDateKey(today()).getTime()) / 86_400_000;
  if (Math.abs(days) > 366) throw new ToolInputError(`"${key}" must be within a year of today.`);
  return value;
}

/** "16:00" (24-hour) or "4:00 PM". */
export function time(args: Record<string, unknown>, key: string) {
  const value = text(args, key, 8);
  if (!value) return undefined;
  const parsed = parseTimeString(value);
  if (!parsed) throw new ToolInputError(`"${key}" must be a time as HH:MM (24-hour).`);
  return parsed;
}

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export function dayLabel(dateKey: string) {
  const offset = Math.round((parseDateKey(dateKey).getTime() - parseDateKey(today()).getTime()) / 86_400_000);
  if (offset === 0) return 'Today';
  if (offset === 1) return 'Tomorrow';
  if (offset === -1) return 'Yesterday';
  const d = parseDateKey(dateKey);
  return `${WEEKDAYS[d.getDay()]} ${d.getDate()} ${MONTHS[d.getMonth()]}`;
}
