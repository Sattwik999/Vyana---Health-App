import {
  MISSING_AI_KEY_MESSAGE,
  buildChatRequestBody,
  getChatProviders,
  type ChatProvider,
  type FitBuddyChatMessage,
} from './aiProviders';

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
  provider: ChatProvider,
  model: string,
  messages: FitBuddyChatMessage[],
  contextPrompt: string,
  callbacks: StreamCallbacks,
) {
  const response = await fetch(provider.endpoint, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${provider.apiKey}`,
    },
    body: buildChatRequestBody(provider, model, messages, contextPrompt, true),
  });

  if (!response.ok) {
    const errorBody = await response.text();
    const error = new Error(
      `${provider.name} stream failed for ${model} (${response.status})${errorBody ? `: ${errorBody}` : ''}`,
    ) as Error & { status?: number };
    error.status = response.status;
    throw error;
  }

  return readStreamResponse(response, callbacks);
}

/**
 * Sends a streaming chat message. On failure it reports the error through
 * `onError`, and the caller falls back to the non-streaming request.
 */
export async function sendFitBuddyMessageStream(
  messages: FitBuddyChatMessage[],
  callbacks: StreamCallbacks,
  contextPrompt = '',
) {
  const providers = getChatProviders();
  if (providers.length === 0) {
    callbacks.onError(new Error(MISSING_AI_KEY_MESSAGE));
    return;
  }

  let lastError: unknown;

  for (const provider of providers) {
    for (const model of provider.models) {
      try {
        await sendStreamRequest(provider, model, messages, contextPrompt, callbacks);
        return;
      } catch (error) {
        lastError = error;
        const status = (error as { status?: number })?.status;

        // Rate limits are per model, so move straight on to the next one.
        if (status === 429) continue;

        // The service is briefly unavailable: retry this model once.
        if (status === 503) {
          await sleep(1000);
          try {
            await sendStreamRequest(provider, model, messages, contextPrompt, callbacks);
            return;
          } catch (retryError) {
            lastError = retryError;
          }
        }
      }
    }
  }

  callbacks.onError(lastError instanceof Error ? lastError : new Error('AI streaming request failed.'));
}
