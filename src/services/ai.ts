// Talks to our own server function (never to OpenAI directly). The AI key stays on the server.
// The feature is hidden unless the app was built with these two settings (see README).

const env = (import.meta as unknown as { env?: Record<string, string | undefined> }).env ?? {};

export const AI_FUNCTION_URL = env.VITE_AI_FUNCTION_URL ?? '';
const ANON_KEY = env.VITE_SUPABASE_ANON_KEY ?? '';

export const aiAvailable = (): boolean => Boolean(AI_FUNCTION_URL && ANON_KEY);

export interface AiResult {
  blob: Blob;
  width: number;
  height: number;
  creditsUsed: number | null;
  creditsLimit: number | null;
}

export class AiError extends Error {
  constructor(
    public code: string,
    message: string,
  ) {
    super(message);
  }
}

const TIMEOUT_MS = 150_000;

export type AiStep = { mode: 'isolate' } | { mode: 'replica'; kind: string };

/** Runs one AI step on our server: isolate the object, or make the realistic 1:12 replica. */
export async function runAiStep(input: Blob, deviceId: string, step: AiStep, signal?: AbortSignal): Promise<AiResult> {
  if (!aiAvailable()) throw new AiError('not_configured', 'AI replicas are not set up yet.');
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    throw new AiError('offline', 'You’re offline. Connect to the internet to make a replica.');
  }
  const form = new FormData();
  form.append('image', input, input.type === 'image/png' ? 'object.png' : 'object.jpg');
  form.append('mode', step.mode);
  if (step.mode === 'replica') form.append('kind', step.kind);
  form.append('device', deviceId);

  const timeout = new AbortController();
  const timer = setTimeout(() => timeout.abort(), TIMEOUT_MS);
  const onAbort = () => timeout.abort();
  signal?.addEventListener('abort', onAbort);
  let res: Response;
  try {
    res = await fetch(AI_FUNCTION_URL, {
      method: 'POST',
      headers: { authorization: `Bearer ${ANON_KEY}`, apikey: ANON_KEY },
      body: form,
      signal: timeout.signal,
    });
  } catch {
    if (signal?.aborted) throw new AiError('cancelled', 'Cancelled.');
    throw new AiError('network', 'The replica service could not be reached. Check your connection and try again.');
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener('abort', onAbort);
  }

  const num = (h: string) => {
    const v = res.headers.get(h);
    return v == null ? null : Number(v);
  };
  if (!res.ok) {
    const body = (await res.json().catch(() => ({}))) as { code?: string; message?: string };
    throw new AiError(body.code ?? `http_${res.status}`, body.message ?? 'Something went wrong. Please try again.');
  }
  const blob = await res.blob();
  if (!blob.size || !blob.type.startsWith('image/')) throw new AiError('empty', 'No picture came back. Please try again.');
  return { blob, width: 1024, height: 1024, creditsUsed: num('x-credits-used'), creditsLimit: num('x-credits-limit') };
}
