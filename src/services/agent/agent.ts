import { toLocalDateKey } from '../../utils/date';
import { FITBUDDY_PROMPT } from '../../utils/fitBuddyPrompt';
import { getChatProviders, trimHistory, type ChatProvider, type FitBuddyChatMessage } from '../aiProviders';
import { AGENT_TOOLS, ToolInputError, type AgentActionRecord, type AgentTool } from './tools';

/**
 * The chat agent: the AI model can ask the app to run tools (add a task, log
 * sleep, change a goal...). The tools run on the phone; their results go back
 * to the model, which then answers. Changes happen straight away and each one
 * can be undone from the chat.
 */

export type AgentAction = AgentActionRecord & { id: string; undone?: boolean };

/** No Groq key: the caller should use plain chat instead. */
export class AgentUnavailableError extends Error {}

type ToolCall = { id: string; name: string; arguments: string };

type WireMessage =
  | { role: 'system' | 'user'; content: string }
  | {
      role: 'assistant';
      content: string | null;
      tool_calls?: { id: string; type: 'function'; function: { name: string; arguments: string } }[];
    }
  | { role: 'tool'; tool_call_id: string; name: string; content: string };

/** Rounds of tool use per message, then the model must answer. */
const MAX_ROUNDS = 5;
/** Changes per message, so a confused model can't run away. */
const MAX_CHANGES = 5;
/** Tool definitions are sent on every round, so history gets a tighter budget than plain chat. */
const AGENT_HISTORY_CHARS = 5000;

export function agentAvailable() {
  return getChatProviders().some((p) => p.name === 'Groq');
}

const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

function timeZoneName() {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || 'local time';
  } catch {
    return 'local time';
  }
}

export function agentInstructions(now: Date) {
  const pad = (n: number) => String(n).padStart(2, '0');
  const dateKey = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
  const spoken = `${WEEKDAYS[now.getDay()]}, ${now.getDate()} ${MONTHS[now.getMonth()]} ${now.getFullYear()}`;
  return [
    '## Acting in the Vyana app',
    'You can make changes in the app with the tools. The user wants you to act directly; they can undo anything from the chat.',
    `- Today is ${spoken} (${dateKey}). The time is ${pad(now.getHours())}:${pad(now.getMinutes())} (${timeZoneName()}).`,
    '- Use YYYY-MM-DD dates and 24-hour HH:MM times. For "in 20 minutes" or "in 2 hours" use in_minutes.',
    '- A plain to-do ("add X to my list") gets no time and no reminder. Only add a time or reminder when the user gives a time or asks to be reminded.',
    '- "Morning" means 08:00, "afternoon" 14:00, "evening" 18:00 and "night" 21:00, but only when the user uses those words.',
    '- "Every Monday" is repeat weekly with weekday monday. "Weekdays" means Monday to Friday only.',
    '- Only make a task repeat when the user asks for the task itself to repeat. A habit they mention in passing ("she always calls every Sunday") is not a repeat request. "Today", "tomorrow" or a date means a one-off.',
    '- When the user asks to schedule something, set a reminder, add to their to-do list, tick something off, log sleep, change a goal, or tells you a lasting fact about themselves, call the matching tool. Do not just describe what they could do.',
    '- To move, reschedule, rename or tick off an existing task, call update_task with its title (or its id from get_day). Never add a second copy of a task.',
    '- For questions about their data, call get_day or get_history instead of guessing.',
    '- If something essential is missing (for example what to remind them about), ask one short question instead of acting.',
    '- When the user says they ate or drank something, call log_food with each item\'s simple name, amount and unit as they said it ("2 rotis" = amount 2, unit piece; "250 gm rice" = 250 g; "a katori of dal" = 1 katori). The app works out calories and protein from its nutrition table; do not calculate them yourself.',
    '- Food is cooked unless they say raw or uncooked. If log_food asks for an estimate for an item it does not know, call it again with your best estimate for the whole amount.',
    '- After logging food, say what was logged with its calories and protein (from the tool result), and how their protein compares with their goal.',
    '- When the user says they did exercises, call log_workout ("3 sets of squats, 60 kg × 8" = sets 3, reps 8, weight_kg 60; set_list if sets differed; pounds × 0.4536; date for an earlier day). Not for workouts they only plan. Then mention anything that went up or set a record.',
    '- For questions about past workouts, lifts or progress, call get_workouts.',
    '- For a workout plan, call create_workout_plan with exercises fitting their goal, level, equipment and injuries, then say it is in Gym → My Routines.',
    '- After acting, reply in one or two short sentences saying what you did. No tables or long lists.',
    '- Only claim an action happened if its tool result says so. If a tool returns an error, fix the input and try again, or tell the user.',
  ].join('\n');
}

export async function runAgent({
  messages,
  contextPrompt = '',
  onToken,
  onAction,
  tools = AGENT_TOOLS,
  now = new Date(),
}: {
  /** The conversation so far, ending with the user's new message. */
  messages: FitBuddyChatMessage[];
  /** The user's profile, goals and today's data (see aiContext). */
  contextPrompt?: string;
  /** Called with reply text as it streams in. */
  onToken?: (token: string) => void;
  /** Called as soon as a change has been made. */
  onAction?: (action: AgentAction) => void;
  tools?: AgentTool[];
  now?: Date;
}): Promise<{ text: string; actions: AgentAction[] }> {
  const groq = getChatProviders().find((p) => p.name === 'Groq');
  if (!groq) throw new AgentUnavailableError('The chat agent needs a Groq API key.');

  const conversation: WireMessage[] = [
    {
      role: 'system',
      content: [FITBUDDY_PROMPT, agentInstructions(now), contextPrompt].filter(Boolean).join('\n\n'),
    },
    ...trimHistory(messages, AGENT_HISTORY_CHARS).map((m) => ({ role: m.role, content: m.text }) as WireMessage),
  ];

  const actions: AgentAction[] = [];
  let text = '';

  for (let round = 0; round <= MAX_ROUNDS; round += 1) {
    let reply: { content: string; toolCalls: ToolCall[] };
    try {
      // On the last round the model may only answer, not call more tools.
      reply = await requestRound(groq, conversation, tools, round === MAX_ROUNDS ? 'none' : 'auto', onToken);
    } catch (error) {
      if (actions.length === 0) throw error;
      // Changes were already made (say the reply hit a rate limit): report them
      // instead of failing, so they still show in the chat with Undo.
      text += `${text ? '\n\n' : ''}Done: ${actions.map((a) => a.summary).join('; ')}.`;
      break;
    }
    text += reply.content;
    if (reply.toolCalls.length === 0) break;

    conversation.push({
      role: 'assistant',
      content: reply.content || null,
      tool_calls: reply.toolCalls.map((call) => ({
        id: call.id,
        type: 'function',
        function: { name: call.name, arguments: call.arguments },
      })),
    });
    for (const call of reply.toolCalls) {
      const output = await runToolCall(call, tools, actions, messages[messages.length - 1]?.text ?? '', onAction);
      conversation.push({ role: 'tool', tool_call_id: call.id, name: call.name, content: JSON.stringify(output) });
    }
  }

  return { text: text.trim(), actions };
}

// ─── Correcting common add_task mistakes ──────────────────────────────────────

const EVERY_WEEKDAY = /\bevery\s+(monday|tuesday|wednesday|thursday|friday|saturday|sunday)\b/gi;
const TODO_LIST = /\b(?:to[- ]?do|task list|my list)\b/i;
const TIME_WORDS =
  /\d|\b(?:remind\w*|notify|alarm|morning|afternoon|evening|night|noon|midnight|at|in an hour|tonight|later)\b/i;

/**
 * Fixes two mistakes models make with add_task, using the user's own words.
 * Both only correct what the model asked for; neither invents a repeat or a time.
 *
 * - "Every Monday" with repeat 'weekdays' (or 'weekly' with no day): becomes
 *   weekly on that day. A one-off task stays one-off, even if the message
 *   mentions a weekly habit ("every Monday is my rest day, add stretching tomorrow").
 * - "Add X to my to-do list" with no time words: drops a time or reminder the
 *   model added on its own.
 */
export function correctTaskArgs(input: Record<string, unknown>, request: string) {
  const choseRepeat = input.repeat === 'weekly' || input.repeat === 'weekdays';
  const weekly = [...request.matchAll(EVERY_WEEKDAY)];
  if (choseRepeat && weekly.length === 1 && !/\b(?:and|or|except|until|starting)\b/i.test(request)) {
    input.repeat = 'weekly';
    input.weekday = weekly[0][1].toLowerCase();
    if (!/\d{4}-|\bfrom\b/i.test(request)) delete input.date;
  }

  if (TODO_LIST.test(request) && !TIME_WORDS.test(request)) {
    delete input.time;
    delete input.in_minutes;
    input.reminder = false;
  }
}

/**
 * "Yesterday I did 4 sets of pull-ups" logged without a date would land on today. Only fills a
 * date the model left out; a date it gave is kept.
 */
export function correctWorkoutArgs(input: Record<string, unknown>, request: string, now = new Date()) {
  if (input.date) return;
  const offset = /\bday before yesterday\b/i.test(request) ? -2 : /\b(?:yesterday|last night)\b/i.test(request) ? -1 : 0;
  if (offset) input.date = toLocalDateKey(new Date(now.getFullYear(), now.getMonth(), now.getDate() + offset));
}

// ─── Running a tool ───────────────────────────────────────────────────────────

async function runToolCall(
  call: ToolCall,
  tools: AgentTool[],
  actions: AgentAction[],
  request: string,
  onAction?: (action: AgentAction) => void,
): Promise<unknown> {
  const tool = tools.find((t) => t.name === call.name);
  if (!tool) return { error: `Unknown tool "${call.name}".` };

  let args: unknown;
  try {
    args = call.arguments.trim() ? JSON.parse(call.arguments) : {};
  } catch {
    return { error: 'Arguments were not valid JSON.' };
  }
  if (!args || typeof args !== 'object' || Array.isArray(args)) return { error: 'Arguments must be a JSON object.' };
  if (tool.changesData && actions.length >= MAX_CHANGES) {
    return { error: `Only ${MAX_CHANGES} changes are allowed per message. Ask the user to send the rest separately.` };
  }

  try {
    const input = args as Record<string, unknown>;
    if (call.name === 'add_task') correctTaskArgs(input, request);
    if (call.name === 'log_workout') correctWorkoutArgs(input, request);
    const result = await tool.run(input);
    if (result.action) {
      const action: AgentAction = { id: call.id, ...result.action };
      actions.push(action);
      onAction?.(action);
    }
    return result.output;
  } catch (error) {
    if (error instanceof ToolInputError) return { error: error.message };
    console.warn('[Agent] Tool failed:', call.name, error);
    return { error: 'That action failed on the phone. Tell the user it did not work.' };
  }
}

// ─── Talking to Groq ──────────────────────────────────────────────────────────

type RoundError = Error & { status?: number; toolUseFailed?: boolean };

async function requestRound(
  provider: ChatProvider,
  conversation: WireMessage[],
  tools: AgentTool[],
  toolChoice: 'auto' | 'none',
  onToken?: (token: string) => void,
): Promise<{ content: string; toolCalls: ToolCall[] }> {
  let lastError: RoundError | undefined;

  // Each model has its own rate limit, so a busy one falls through to the next.
  for (const model of provider.models) {
    for (let attempt = 0; attempt < 2; attempt += 1) {
      try {
        const response = await fetch(provider.endpoint, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${provider.apiKey}` },
          body: JSON.stringify({
            model,
            messages: conversation,
            tools: tools.map((t) => ({
              type: 'function',
              function: { name: t.name, description: t.description, parameters: t.parameters },
            })),
            tool_choice: toolChoice,
            stream: true,
            // Groq recommends 0-0.5 for tool use; a retry after a malformed call goes to 0.
            temperature: attempt === 0 ? 0.3 : 0,
            max_completion_tokens: 2048,
            reasoning_effort: 'low',
            include_reasoning: false,
          }),
        });
        if (!response.ok) throw await roundError(response, model);
        return await readRound(response, onToken);
      } catch (error) {
        lastError = error as RoundError;
        // A malformed tool call is worth one more careful try on the same model.
        if (lastError.toolUseFailed && attempt === 0) continue;
        break;
      }
    }
  }
  throw lastError ?? new Error('AI request failed.');
}

async function roundError(response: Response, model: string): Promise<RoundError> {
  const body = await response.text();
  let message = body;
  try {
    message = (JSON.parse(body) as { error?: { message?: string } }).error?.message ?? body;
  } catch {
    // Not JSON; keep the raw text.
  }
  const error: RoundError = new Error(`Groq request failed for ${model} (${response.status}): ${message}`);
  error.status = response.status;
  error.toolUseFailed = /tool_use_failed|failed_generation/i.test(body);
  return error;
}

/** Reads one streamed reply: text goes to onToken, tool calls are put back together by index. */
async function readRound(response: Response, onToken?: (token: string) => void) {
  const parser = createRoundParser(onToken);
  const reader = response.body?.getReader();
  if (!reader) {
    parser.push(await response.text());
    return parser.finish();
  }
  const decoder = new TextDecoder();
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      parser.push(decoder.decode(value, { stream: true }));
    }
  } finally {
    reader.releaseLock();
  }
  return parser.finish();
}

export function createRoundParser(onToken?: (token: string) => void) {
  let buffer = '';
  let content = '';
  const calls = new Map<number, ToolCall>();

  function handleLine(line: string) {
    const trimmed = line.trim();
    if (!trimmed.startsWith('data:')) return;
    const data = trimmed.slice(5).trim();
    if (!data || data === '[DONE]') return;

    let parsed: {
      error?: { message?: string; code?: string };
      choices?: {
        delta?: {
          content?: string | null;
          tool_calls?: { index?: number; id?: string; function?: { name?: string; arguments?: string } }[];
        };
      }[];
    };
    try {
      parsed = JSON.parse(data);
    } catch {
      return; // Skip a malformed chunk.
    }
    if (parsed.error) {
      const error: RoundError = new Error(parsed.error.message ?? 'The AI stream reported an error.');
      error.toolUseFailed = /tool_use_failed|failed_generation/i.test(JSON.stringify(parsed.error));
      throw error;
    }

    const delta = parsed.choices?.[0]?.delta;
    if (delta?.content) {
      content += delta.content;
      onToken?.(delta.content);
    }
    for (const part of delta?.tool_calls ?? []) {
      const index = part.index ?? 0;
      const call = calls.get(index) ?? { id: '', name: '', arguments: '' };
      if (part.id) call.id = part.id;
      if (part.function?.name) call.name += part.function.name;
      if (part.function?.arguments) call.arguments += part.function.arguments;
      calls.set(index, call);
    }
  }

  return {
    push(chunk: string) {
      buffer += chunk;
      const lines = buffer.split('\n');
      buffer = lines.pop() ?? '';
      lines.forEach(handleLine);
    },
    finish() {
      if (buffer) handleLine(buffer);
      buffer = '';
      const toolCalls = [...calls.entries()]
        .sort(([a], [b]) => a - b)
        .map(([index, call]) => ({ ...call, id: call.id || `call_${index}_${Date.now()}` }));
      return { content, toolCalls };
    },
  };
}
