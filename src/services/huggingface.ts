import { FITBUDDY_PROMPT } from '../utils/fitBuddyPrompt';

const HUGGINGFACE_CHAT_ENDPOINT = 'https://router.huggingface.co/v1/chat/completions';
const HUGGINGFACE_MODELS = ['meta-llama/Meta-Llama-3-8B-Instruct:fastest', 'meta-llama/Llama-3.2-1B-Instruct:fastest'] as const;

export type FitBuddyRole = 'user' | 'assistant';

export type FitBuddyChatMessage = {
  role: FitBuddyRole;
  text: string;
  timestamp: number;
};

type HuggingFaceChatResponse = {
  choices?: Array<{
    message?: {
      content?: string;
    };
  }>;
  error?: string;
};

function extractHuggingFaceText(payload: unknown) {
  const data = payload as HuggingFaceChatResponse;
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

function isRetryableStatus(status: number) {
  return status === 429 || status === 503;
}

function isQuotaError(error: unknown) {
  return error instanceof Error && /quota|rate limit|limit reached/i.test(error.message);
}

function sleep(ms: number) {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

async function sendHuggingFaceRequest(model: string, apiKey: string, messages: FitBuddyChatMessage[], systemPrompt: string) {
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
        ...messages.map((message) => ({
          role: message.role,
          content: message.text,
        })),
      ],
      stream: false,
      parameters: {
        temperature: 0.7,
        max_tokens: 900,
      },
    }),
  });

  if (!response.ok) {
    const errorBody = await readErrorBody(response);
    const error = new Error(
      `Hugging Face request failed for ${model} with status ${response.status}${errorBody ? `: ${errorBody}` : ''}`,
    ) as Error & { status?: number };
    error.status = response.status;
    throw error;
  }

  const data = await response.json();
  const text = extractHuggingFaceText(data);

  if (!text) {
    throw new Error(`Hugging Face returned an empty response for ${model}.`);
  }

  return text;
}

export async function sendFitBuddyMessage(messages: FitBuddyChatMessage[], contextPrompt = '') {
  const apiKey = process.env.EXPO_PUBLIC_HF_API_KEY;

  if (!apiKey) {
    throw new Error('Missing Hugging Face API key. Add EXPO_PUBLIC_HF_API_KEY to your .env file and restart Expo.');
  }

  let lastError: unknown;
  let quotaError: unknown;

  for (const model of HUGGINGFACE_MODELS) {
    try {
      return await sendHuggingFaceRequest(model, apiKey, messages, contextPrompt);
    } catch (error) {
      lastError = error;
      if (isQuotaError(error)) {
        quotaError = error;
      }

      const status = getStatusFromError(error);

      if (status && isRetryableStatus(status)) {
        await sleep(1000);

        try {
          return await sendHuggingFaceRequest(model, apiKey, messages, contextPrompt);
        } catch (retryError) {
          lastError = retryError;
        }
      }
    }
  }

  if (quotaError instanceof Error) {
    throw quotaError;
  }

  if (lastError instanceof Error) {
    throw lastError;
  }

  throw new Error('Hugging Face request failed.');
}