# My Life Boutique

Your real life, shrunk into a handcrafted 1:12 miniature world. Version 0.9: everything except accounts/friends (Stage 9). AI miniatures (Stage 5) are built and switch on when you connect them: see docs/connect-ai.md.

## What works now

- **Realistic wardrobe** (new direction): an oak wardrobe with a brass rail, bag shelf, shoe shelf and wardrobe
  floor. Every piece is its own transparent image placed by anchor, real-world size at 1:12, depth, cast and
  contact shadows, with the wardrobe frame drawn in front. Tap a piece to open it; drag it along the rail or
  between shelves (shoes can't go on the rail). Tapping is pixel-accurate, so overlapping clothes can each be picked.
  Eight demo pieces are code-rendered stand-ins (`tools/miniatures/`), labelled "Sample".
- **Beauty room**: a vanity corner seen close up (80 × 100 cm) with an arched mirror, four glass shelves and a
  marble-topped vanity. Perfumes and make-up stand on the vanity or the shelves, at 1:12 like everything else;
  pieces further back look slightly smaller. Six code-rendered samples. Switch rooms with the chips on Home.
- **Rooms are data**: each room is a template in `src/domain/scenes.ts` (artwork layers, anchors, what each anchor
  accepts, capacity). A new piece goes to the room that takes its type; a new room is a template plus artwork.
- **Replica pipeline**: photo → frame → type and real size → AI isolation (confirm) → AI 1:12 replica with an
  automatic likeness check (colours and outline; one automatic retry) → memory → straight into the room for its type (clothes, bags and shoes: wardrobe; perfumes and make-up: beauty room).
  The original photo is always kept. Without AI connected, the photo is saved and the replica can be made later.
- **AI clay miniatures** (Stage 5, off until connected): in Capture choose "Clay miniature"; asks consent once, sends
  only the framed square to our own server function, which calls OpenAI with a transparent background. Remake
  or go back to the photo from any item. Free monthly limit per device plus an overall monthly cost cap; failed
  attempts are refunded. Setup: `docs/connect-ai.md`.
- **Works offline** (Stage 10): after the first visit the app opens and works without internet. Add it to your
  Home Screen for the full app feel.
- **Collections** (Stage 6): sort by newest, oldest, name or category; edit name, category, date, place and
  memory; choose a collection's cover.
- **Accessibility** (Stage 10): every control has a name, touch targets are at least 44 px, text meets 4.5:1 contrast.
- **My Life Wrapped** (Stage 8): a story-style monthly recap from the card on Home, or Me → My Life Wrapped.
  Pages appear only when there is real content: cover, most collected category, favourites, places, memories,
  first and latest treasure, closing. Month picker, swipe or arrow keys, Replay, and Share my month (1080×1920).
  Every number is counted from your items; nothing is estimated.
- **Social Studio** (Stage 7): Share button on Home, or Me → Social Studio. Three templates (Monthly favorites,
  My little boutique, Little things), three sizes (Story 1080×1920, Post 1080×1350, Square 1080×1080), editable
  title, four backgrounds, pick your treasures, names on/off, optional small signature. Share opens the phone's
  share sheet (save to Photos, Instagram…); otherwise it downloads a PNG.
- **Capture** (Stage 4): take a photo or choose one, frame it (drag, pinch, zoom slider), preview it, add name,
  category, date, memory and place, and save. It can go straight onto a shelf. Photos are resized to 1600 px and
  hidden metadata (GPS location etc.) is removed. Until AI arrives (Stage 5) the collectible is a framed
  "photo cutout", labelled "Photo".
- **Arrange** (Stage 3): drag items from the tray onto shelves, between shelves (swaps), or back to the tray;
  or tap an item and then tap a spot. Undo, Reset (back to last save), Clear, wall, floor, awning and shelf
  colours, ready-made looks. Changes are a draft until Save; Cancel asks before throwing changes away.

- Onboarding: name your boutique, pick a look, pick interests, start with or without sample items.
- Home: the layered miniature boutique (facade, awning, live name sign, shelves, table, decor), each item tappable.
- Collections: library grid, search, category and favourite filters, custom collections (create, rename, delete).
- Collectible detail: miniature and photo side by side, memory, favourite, edit, place on or take off the shelf, delete.
- Me: name and look, privacy summary, remove sample items, export data (JSON), delete everything.
- Everything is saved on the device (IndexedDB) and survives reloads.
- Sample items are hand-drawn placeholders, always labelled "Sample". Nothing pretends to be AI.

Not yet built (on purpose): accounts, cloud sync and friends (Stage 9).

## Put it online with GitHub Pages (works from an iPad)

1. On github.com create a new repository, e.g. `my-life-boutique`.
2. Upload the contents of this folder (Add file → Upload files). Keep the `.github` folder: it holds the build script.
   On iPad, if Safari hides the `.github` folder, create the file `.github/workflows/deploy.yml` with
   Add file → Create new file and paste its contents.
3. In the repository: Settings → Pages → Build and deployment → Source: **GitHub Actions**.
4. Open the **Actions** tab. The "Deploy to GitHub Pages" run takes about a minute. A green tick means the app
   passed its type check and built. The link appears in the run summary
   (usually `https://<your-username>.github.io/my-life-boutique/`).
5. On iPhone or iPad, open the link in Safari → Share → Add to Home Screen.

Every later upload to `main` rebuilds and republishes automatically.

## Running it on a computer (optional)

```bash
npm install
npm run dev        # local preview with live reload
npm run build      # type check + production build into dist/
```

## Project structure

```
src/
  domain/     data types, categories, themes and the room layout (no React)
  data/       IndexedDB wrapper, repositories, sample data
  state/      the app store: all actions that change data
  ui/         design tokens, global styles, shared components
  assets/     sample miniature illustrations (placeholders)
  features/   screens: onboarding, home, boutique, collections, capture, profile
```

Rule of thumb: screens call `actions` from the store; only `data/` touches storage. In Stage 9 a cloud
repository can replace the local one without changing any screen.

## Changing the look

All colours, fonts, spacing and motion live in `src/ui/tokens.css`. The boutique's three looks are in
`src/domain/themes.ts`, together with the shelf slot positions.
