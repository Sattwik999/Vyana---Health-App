import { FITBUDDY_PROMPT } from '../utils/fitBuddyPrompt';
import type { FitBuddyChatMessage } from './huggingface';

const HUGGINGFACE_CHAT_ENDPOINT = 'https://router.huggingface.co/v1/chat/completions';
const HUGGINGFACE_MODELS = [
  'meta-llama/Meta-Llama-3-8B-Instruct:fastest',
  'meta-llama/Llama-3.2-1B-Instruct:fastest',
] as const;

type StreamCallbacks = {
  onToken: (token: string) => void;
  onComplete: (fullText: string) => void;
  onError: (error: Error) => void;
};

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function readStreamResponse(response: Response, callbacks: StreamCallbacks) {
  const reader = response.body?.getReader();
  if (!reader) {
    throw new Error('No readable stream available');
  }

  const decoder = new TextDecoder();
  let fullText = '';
  let buffer = '';

  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;

      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split('\n');
      buffer = lines.pop() ?? '';

      for (const line of lines) {
        const trimmed = line.trim();
        if (!trimmed || !trimmed.startsWith('data: ')) continue;

        const data = trimmed.slice(6);
        if (data === '[DONE]') continue;

        try {
          const parsed = JSON.parse(data) as {
            choices?: Array<{ delta?: { content?: string } }>;
          };
          const token = parsed.choices?.[0]?.delta?.content;
          if (token) {
            fullText += token;
            callbacks.onToken(token);
          }
        } catch {
          // Skip malformed JSON chunks
        }
      }
    }

    callbacks.onComplete(fullText);
    return fullText;
  } finally {
    reader.releaseLock();
  }
}

async function sendStreamRequest(
  model: string,
  apiKey: string,
  messages: FitBuddyChatMessage[],
  systemPrompt: string,
  callbacks: StreamCallbacks,
) {
  const response = await fetch(HUGGINGFACE_CHAT_ENDPOINT, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model,
      messages: [
        {
          role: 'system',
          content: [FITBUDDY_PROMPT, systemPrompt].filter(Boolean).join('\n\n'),
        },
        ...messages.map((msg) => ({
          role: msg.role,
          content: msg.text,
        })),
      ],
      stream: true,
      parameters: {
        temperature: 0.7,
        max_tokens: 900,
      },
    }),
  });

  if (!response.ok) {
    const errorBody = await response.text();
    const error = new Error(
      `HF stream failed for ${model} (${response.status})${errorBody ? `: ${errorBody}` : ''}`,
    ) as Error & { status?: number };
    (error as any).status = response.status;
    throw error;
  }

  return readStreamResponse(response, callbacks);
}

/**
 * Sends a streaming chat message. Falls back to non-streaming if streaming
 * is not supported by the endpoint (older models).
 */
export async function sendFitBuddyMessageStream(
  messages: FitBuddyChatMessage[],
  callbacks: StreamCallbacks,
  contextPrompt = '',
) {
  const apiKey = process.env.EXPO_PUBLIC_HF_API_KEY;
  if (!apiKey) {
    callbacks.onError(
      new Error('Missing Hugging Face API key. Add EXPO_PUBLIC_HF_API_KEY to .env and restart Expo.'),
    );
    return;
  }

  let lastError: unknown;

  for (const model of HUGGINGFACE_MODELS) {
    try {
      await sendStreamRequest(model, apiKey, messages, contextPrompt, callbacks);
      return;
    } catch (error) {
      lastError = error;
      const status = (error as any)?.status;

      // Retry once on rate limit / unavailable
      if (status === 429 || status === 503) {
        await sleep(1000);
        try {
          await sendStreamRequest(model, apiKey, messages, contextPrompt, callbacks);
          return;
        } catch (retryError) {
          lastError = retryError;
        }
      }
    }
  }

  // If streaming failed entirely, fall back to non-stream via the callback
  callbacks.onError(
    lastError instanceof Error ? lastError : new Error('Hugging Face streaming request failed.'),
  );
}
