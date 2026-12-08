import {
  MISSING_AI_KEY_MESSAGE,
  buildChatRequestBody,
  getChatProviders,
  type ChatProvider,
  type FitBuddyChatMessage,
} from './aiProviders';

export type { FitBuddyChatMessage, FitBuddyRole } from './aiProviders';

type ChatCompletionResponse = {
  choices?: Array<{
    message?: {
      content?: string;
    };
  }>;
};

function extractReplyText(payload: unknown) {
  const data = payload as ChatCompletionResponse;
  return data.choices?.[0]?.message?.content?.trim() ?? '';
}

async function readErrorBody(response: Response) {
  const text = await response.text();

  if (!text) {
    return '';
  }

  try {
    const data = JSON.parse(text) as {
      error?: {
        message?: string;
      };
    };

    return data.error?.message ?? text;
  } catch {
    return text;
  }
}

function getStatusFromError(error: unknown) {
  if (error && typeof error === 'object' && 'status' in error) {
    const status = (error as { status?: unknown }).status;

    if (typeof status === 'number') {
      return status;
    }
  }

  return undefined;
}

function isRateLimitError(error: unknown) {
  return (
    getStatusFromError(error) === 429 ||
    (error instanceof Error && /quota|rate limit|limit reached/i.test(error.message))
  );
}

function sleep(ms: number) {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

async function sendChatRequest(
  provider: ChatProvider,
  model: string,
  messages: FitBuddyChatMessage[],
  contextPrompt: string,
) {
  const response = await fetch(provider.endpoint, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${provider.apiKey}`,
    },
    body: buildChatRequestBody(provider, model, messages, contextPrompt, false),
  });

  if (!response.ok) {
    const errorBody = await readErrorBody(response);
    const error = new Error(
      `${provider.name} request failed for ${model} with status ${response.status}${errorBody ? `: ${errorBody}` : ''}`,
    ) as Error & { status?: number };
    error.status = response.status;
    throw error;
  }

  const data = await response.json();
  const text = extractReplyText(data);

  if (!text) {
    throw new Error(`${provider.name} returned an empty response for ${model}.`);
  }

  return text;
}

export async function sendFitBuddyMessage(messages: FitBuddyChatMessage[], contextPrompt = '') {
  const providers = getChatProviders();

  if (providers.length === 0) {
    throw new Error(MISSING_AI_KEY_MESSAGE);
  }

  let lastError: unknown;
  let rateLimitError: unknown;

  for (const provider of providers) {
    for (const model of provider.models) {
      try {
        return await sendChatRequest(provider, model, messages, contextPrompt);
      } catch (error) {
        lastError = error;

        // Rate limits are per model, so move straight on to the next one.
        if (isRateLimitError(error)) {
          rateLimitError = error;
          continue;
        }

        // The service is briefly unavailable: retry this model once.
        if (getStatusFromError(error) === 503) {
          await sleep(1000);

          try {
            return await sendChatRequest(provider, model, messages, contextPrompt);
          } catch (retryError) {
            lastError = retryError;
          }
        }
      }
    }
  }

  if (rateLimitError instanceof Error) {
    throw rateLimitError;
  }

  if (lastError instanceof Error) {
    throw lastError;
  }

  throw new Error('AI request failed.');
}
