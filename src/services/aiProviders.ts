import { FITBUDDY_PROMPT } from '../utils/fitBuddyPrompt';

/**
 * AI providers for FitBuddy, tried in order: Groq first, then Hugging Face.
 * A provider is used only when its API key is set in .env.
 */

export type FitBuddyRole = 'user' | 'assistant';

export type FitBuddyChatMessage = {
  role: FitBuddyRole;
  text: string;
  timestamp: number;
};

export type ChatProvider = {
  name: string;
  endpoint: string;
  apiKey: string;
  models: readonly string[];
  /** Provider-specific request fields (sampling, token limits, reasoning). */
  options: Record<string, unknown>;
};

// Expo only inlines EXPO_PUBLIC_ variables written exactly as `process.env.NAME`.
const GROQ_API_KEY = process.env.EXPO_PUBLIC_GROQ_API_KEY;
const HF_API_KEY = process.env.EXPO_PUBLIC_HF_API_KEY;

export const aiConfigured = Boolean(GROQ_API_KEY || HF_API_KEY);

export const MISSING_AI_KEY_MESSAGE =
  'Missing AI API key. Add EXPO_PUBLIC_GROQ_API_KEY to your .env file and restart Expo.';

export function getChatProviders(): ChatProvider[] {
  const providers: ChatProvider[] = [];

  if (GROQ_API_KEY) {
    providers.push({
      name: 'Groq',
      endpoint: 'https://api.groq.com/openai/v1/chat/completions',
      apiKey: GROQ_API_KEY,
      // Groq shut down its Llama models for free accounts on 2026-08-16.
      // Each model has its own rate limit, so the second one adds capacity.
      models: ['openai/gpt-oss-120b', 'openai/gpt-oss-20b'],
      options: {
        temperature: 0.6,
        // gpt-oss reasons before answering; leave room for that on top of the ~900-token reply.
        max_completion_tokens: 2048,
        reasoning_effort: 'low',
        include_reasoning: false,
      },
    });
  }

  if (HF_API_KEY) {
    providers.push({
      name: 'Hugging Face',
      endpoint: 'https://router.huggingface.co/v1/chat/completions',
      apiKey: HF_API_KEY,
      models: ['meta-llama/Meta-Llama-3-8B-Instruct:fastest', 'meta-llama/Llama-3.2-1B-Instruct:fastest'],
      options: {
        temperature: 0.7,
        max_tokens: 900,
      },
    });
  }

  return providers;
}

// Groq's free tier allows 8K tokens per minute, so only recent history is sent.
// ~8,000 characters is roughly 2,000 tokens.
const HISTORY_CHAR_BUDGET = 8000;

export function trimHistory(messages: FitBuddyChatMessage[], charBudget = HISTORY_CHAR_BUDGET) {
  const kept: FitBuddyChatMessage[] = [];
  let used = 0;

  for (let i = messages.length - 1; i >= 0; i -= 1) {
    used += messages[i].text.length;
    // Always keep the newest message, even if it alone is over budget.
    if (kept.length > 0 && used > charBudget) break;
    kept.unshift(messages[i]);
  }

  return kept;
}

export function buildChatRequestBody(
  provider: ChatProvider,
  model: string,
  messages: FitBuddyChatMessage[],
  contextPrompt: string,
  stream: boolean,
) {
  return JSON.stringify({
    model,
    messages: [
      {
        role: 'system',
        content: [FITBUDDY_PROMPT, contextPrompt].filter(Boolean).join('\n\n'),
      },
      ...trimHistory(messages).map((message) => ({
        role: message.role,
        content: message.text,
      })),
    ],
    stream,
    ...provider.options,
  });
}
