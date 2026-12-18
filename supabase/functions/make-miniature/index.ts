// Supabase Edge Function: isolates an object from a photo, then makes a photorealistic 1:12 miniature replica (OpenAI).
// The OpenAI key lives only here (as a Supabase secret), never in the app.
//
// Secrets to set (Supabase dashboard → Edge Functions → Secrets):
//   OPENAI_API_KEY        required
//   MLB_IMAGE_MODEL       optional, default gpt-image-2.5-flare (must support transparent backgrounds)
//   MLB_IMAGE_QUALITY     optional, default medium (low | medium | high): quality of replicas
//   MLB_ISOLATE_QUALITY   optional, default low: quality of the isolation step
//   MLB_FREE_PER_MONTH    optional, default 20 credits per device per month (one item uses 2: isolate + replica)
//   MLB_GLOBAL_PER_MONTH  optional, default 300 miniatures per month for the whole app (cost cap)
//   MLB_ALLOWED_ORIGINS   optional, comma-separated, default https://pham-gif42.github.io
// SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are provided by Supabase automatically.

const MAX_BYTES = 6 * 1024 * 1024;

// Shared camera, light and craft for every replica, so all objects belong in the same rooms.
const CRAFT =
  'Create a photorealistic 1:12 scale dollhouse miniature replica of exactly this object, as made by a professional miniature artisan ' +
  'and photographed in a studio: real fabric with visible weave and stitched seams, real leather with grain and painted edges, ' +
  'real wood, glass and metal. Keep every recognisable detail of the original: silhouette, proportions, colours, print or pattern ' +
  'and its scale, trims, buttons, hardware and any label or logo exactly as photographed, without adding or enlarging anything. ' +
  'Soft natural window light from the upper left, gentle fill. Fully isolated on a transparent background with no floor, no wall, ' +
  'no props, no hands, no mannequin, no shadow outside the object. Not a toy, not a cartoon, not clay, not an illustration.';

const POSES: Record<string, string> = {
  dress: 'Show it straight from the front as if hanging on a hanger, shoulders level at the very top of the image, sleeves relaxed, no hanger visible.',
  top: 'Show it straight from the front as if hanging on a hanger, shoulders level at the very top of the image, sleeves relaxed, no hanger visible.',
  outerwear: 'Show it straight from the front as if hanging on a hanger, closed, shoulders level at the very top of the image, no hanger visible.',
  bottoms: 'Show it folded once over an invisible bar, straight from the front, waistband at the top.',
  bag: 'Three-quarter front view, handles or strap standing upright, standing on its base.',
  shoes: 'The pair side by side seen from the side, toes pointing left, standing on their soles.',
  bottle: 'Straight front view with a very slight top-down angle, standing upright.',
  cosmetic: 'Straight front view with a very slight top-down angle, standing upright.',
  book: 'Cover facing forward at a slight angle, standing upright, showing a little of the spine.',
  drink: 'Three-quarter view at table height, standing upright.',
  food: 'Three-quarter view at table height, on its plate or wrapper if it had one.',
  flowers: 'Three-quarter view, in its vase or wrapping as photographed, standing upright.',
  souvenir: 'Three-quarter front view, standing upright on its base.',
};

const ISOLATE =
  'Isolate the single main object in this photo on a fully transparent background. Do not change the object in any way: ' +
  'same shape, colours, pattern, texture, logos and details. Remove everything else, including people, hands, hangers, furniture and the floor. ' +
  'Show the whole object, centred.';

type Env = (name: string) => string | undefined;

const json = (status: number, body: Record<string, unknown>, headers: HeadersInit) =>
  new Response(JSON.stringify(body), { status, headers: { ...headers, 'content-type': 'application/json' } });

function corsHeaders(origin: string | null, env: Env): Record<string, string> {
  const allowed = (env('MLB_ALLOWED_ORIGINS') ?? 'https://pham-gif42.github.io').split(',').map((s) => s.trim());
  const ok = origin && (allowed.includes(origin) || /^http:\/\/localhost(:\d+)?$/.test(origin));
  return {
    'access-control-allow-origin': ok ? origin : allowed[0],
    'access-control-allow-methods': 'POST, OPTIONS',
    'access-control-allow-headers': 'authorization, apikey, content-type, x-client-info',
    'access-control-expose-headers': 'x-credits-used, x-credits-limit',
    vary: 'origin',
  };
}

async function rpc(env: Env, fn: string, args: Record<string, unknown>) {
  const res = await fetch(`${env('SUPABASE_URL')}/rest/v1/rpc/${fn}`, {
    method: 'POST',
    headers: {
      apikey: env('SUPABASE_SERVICE_ROLE_KEY') ?? '',
      authorization: `Bearer ${env('SUPABASE_SERVICE_ROLE_KEY') ?? ''}`,
      'content-type': 'application/json',
    },
    body: JSON.stringify(args),
  });
  if (!res.ok) throw new Error(`usage ${fn} failed: ${res.status}`);
  return res.json();
}

export async function handler(req: Request, env: Env): Promise<Response> {
  const cors = corsHeaders(req.headers.get('origin'), env);
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors });
  if (req.method !== 'POST') return json(405, { code: 'method', message: 'Use POST.' }, cors);

  const apiKey = env('OPENAI_API_KEY');
  if (!apiKey) return json(503, { code: 'not_configured', message: 'AI is not set up yet.' }, cors);

  let form: FormData;
  try {
    form = await req.formData();
  } catch {
    return json(400, { code: 'bad_request', message: 'Send the photo as form data.' }, cors);
  }
  const image = form.get('image');
  const mode = String(form.get('mode') ?? 'replica');
  const kind = String(form.get('kind') ?? '');
  const device = String(form.get('device') ?? '').slice(0, 64);
  if (!(image instanceof File) || !/^image\/(jpeg|png|webp)$/.test(image.type)) {
    return json(400, { code: 'bad_image', message: 'Please send a JPEG, PNG or WebP photo.' }, cors);
  }
  if (image.size > MAX_BYTES) return json(413, { code: 'too_large', message: 'That photo is too large.' }, cors);
  if (!/^[a-zA-Z0-9_-]{8,64}$/.test(device)) return json(400, { code: 'bad_device', message: 'Missing device id.' }, cors);
  if (mode !== 'isolate' && mode !== 'replica') return json(400, { code: 'bad_mode', message: 'Unknown step.' }, cors);
  if (mode === 'replica' && !POSES[kind]) return json(400, { code: 'bad_kind', message: 'Please choose what the object is.' }, cors);
  const prompt = mode === 'isolate' ? ISOLATE : `${CRAFT} ${POSES[kind]}`;
  const quality = mode === 'isolate' ? env('MLB_ISOLATE_QUALITY') ?? 'low' : env('MLB_IMAGE_QUALITY') ?? 'medium';

  const month = new Date().toISOString().slice(0, 7);
  const deviceLimit = Number(env('MLB_FREE_PER_MONTH') ?? 20);
  const globalLimit = Number(env('MLB_GLOBAL_PER_MONTH') ?? 300);

  let claim: { allowed: boolean; used: number; device_limit: number };
  try {
    const rows = await rpc(env, 'claim_generation', { p_device: device, p_month: month, p_device_limit: deviceLimit, p_global_limit: globalLimit });
    claim = Array.isArray(rows) ? rows[0] : rows;
  } catch (err) {
    console.error(err);
    return json(503, { code: 'usage_unavailable', message: 'Please try again in a moment.' }, cors);
  }
  const creditHeaders = { ...cors, 'x-credits-used': String(claim.used), 'x-credits-limit': String(claim.device_limit) };
  if (!claim.allowed) {
    return json(429, { code: 'limit', message: 'You have used this month’s free miniature credits.', used: claim.used, limit: claim.device_limit }, creditHeaders);
  }

  const body = new FormData();
  body.append('model', env('MLB_IMAGE_MODEL') ?? 'gpt-image-2.5-flare');
  body.append('image[]', image, image.type === 'image/png' ? 'object.png' : 'object.jpg');
  body.append('prompt', prompt);
  body.append('background', 'transparent');
  body.append('output_format', 'png');
  body.append('size', '1024x1024');
  body.append('quality', quality);
  body.append('n', '1');

  const refund = () => rpc(env, 'refund_generation', { p_device: device, p_month: month }).catch(() => undefined);

  let res: Response;
  try {
    res = await fetch('https://api.openai.com/v1/images/edits', {
      method: 'POST',
      headers: { authorization: `Bearer ${apiKey}` },
      body,
    });
  } catch (err) {
    console.error(err);
    await refund();
    return json(502, { code: 'provider_unreachable', message: 'The AI service could not be reached. Please try again.' }, cors);
  }

  if (!res.ok) {
    const detail = await res.json().catch(() => ({}));
    const code = detail?.error?.code ?? '';
    console.error('openai error', res.status, code, detail?.error?.message);
    await refund();
    if (code === 'moderation_blocked' || code === 'content_policy_violation') {
      return json(422, { code: 'blocked', message: 'This photo can’t be turned into a miniature. Try another one.' }, cors);
    }
    return json(502, { code: 'provider_error', message: 'The AI service had a problem. Please try again.' }, cors);
  }

  const out = await res.json().catch(() => null);
  const b64: string | undefined = out?.data?.[0]?.b64_json;
  if (!b64) {
    await refund();
    return json(502, { code: 'empty', message: 'No image came back. Please try again.' }, cors);
  }
  const bytes = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
  return new Response(bytes, { status: 200, headers: { ...creditHeaders, 'content-type': 'image/png', 'cache-control': 'no-store' } });
}

// Supabase runs this file with Deno.
declare const Deno: { serve?: (h: (req: Request) => Promise<Response>) => void; env: { get(name: string): string | undefined } } | undefined;
if (typeof Deno !== 'undefined' && Deno.serve) {
  Deno.serve((req) => handler(req, (n) => Deno!.env.get(n)));
}
