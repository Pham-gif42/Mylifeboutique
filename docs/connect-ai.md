# Switch on AI miniature replicas

The app already contains everything for realistic 1:12 miniature replicas. It stays hidden until you connect two services.
About 20 minutes, all in a browser (works on iPad).

## What it costs

OpenAI charges per image. The server function limits use so costs stay predictable:

- Each item uses two credits: one cheap isolation step (low quality) and one replica step.
- `MLB_FREE_PER_MONTH` (default 20 credits, about 10 items): per device per month.
- `MLB_GLOBAL_PER_MONTH` (default 300): miniatures per month for the whole app. When reached, nobody can make
  more until next month. Set this to what you are happy to spend, divided by the price per image on
  OpenAI's pricing page.
- When OpenAI fails or refuses a photo, the credit is given back.

## 1. OpenAI key

1. Go to platform.openai.com → sign in → **API keys** → **Create new secret key**. Copy it (starts with `sk-`).
2. Under **Billing**, add a payment method and set a **monthly budget limit** (a second safety net).

Never paste this key into the app, GitHub or a chat. It only goes into Supabase in step 3.

## 2. Supabase project

1. supabase.com → **New project**, name it `my-life-boutique`.
2. **SQL Editor** → New query → paste the whole file `supabase/migrations/0001_generation_usage.sql` → **Run**.

## 3. The server function

1. Supabase → **Edge Functions** → **Deploy a new function** → **Via editor**. Name it exactly `make-miniature`.
2. Replace the example code with the whole file `supabase/functions/make-miniature/index.ts` → **Deploy**.
3. Edge Functions → **Secrets** → add `OPENAI_API_KEY` = your key from step 1.
   Optional: `MLB_FREE_PER_MONTH`, `MLB_GLOBAL_PER_MONTH`, `MLB_IMAGE_MODEL` (default `gpt-image-2.5-flare`),
   `MLB_IMAGE_QUALITY` for replicas (`low`, `medium` default, `high`), `MLB_ISOLATE_QUALITY` (default `low`).
4. Copy the function's URL. It looks like `https://<project>.supabase.co/functions/v1/make-miniature`.

## 4. Tell the app where to find it

1. Supabase → **Project Settings** → **API Keys** → copy the **anon / publishable** key (safe to be public).
2. GitHub → your repository → **Settings** → **Secrets and variables** → **Actions** → **Variables** tab →
   **New repository variable**, twice:
   - `AI_FUNCTION_URL` = the URL from step 3.4
   - `SUPABASE_ANON_KEY` = the key from 4.1
3. **Actions** tab → **Deploy to GitHub Pages** → **Run workflow**.

When the run is green, open the app: Capture now has two extra steps, "Is this the right object?" and
"Your miniature replica", and finished replicas go straight into the wardrobe.

If you set up the earlier clay version: paste the new `index.ts` into the `make-miniature` function again and Deploy.
Nothing else changes.

## Turning it off

Delete the two GitHub variables and run the workflow again, or remove `OPENAI_API_KEY` in Supabase.
