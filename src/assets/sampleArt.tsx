// Hand-drawn vector stand-ins for the sample collectibles (demo mode only).
// They are layout placeholders in the clay style, not AI results, and the UI
// always labels them "Sample". Final art follows the asset spec in the plan.

import type { ReactNode } from 'react';

/** The gradients every illustration uses. */
export function ArtGradients() {
  return (
    <defs>
      <radialGradient id="mlb-hl" cx="0.3" cy="0.25" r="0.6">
        <stop offset="0" stopColor="#fff" stopOpacity="0.75" />
        <stop offset="1" stopColor="#fff" stopOpacity="0" />
      </radialGradient>
      <radialGradient id="mlb-shadow" cx="0.5" cy="0.5" r="0.5">
        <stop offset="0" stopColor="#5B4038" stopOpacity="0.3" />
        <stop offset="1" stopColor="#5B4038" stopOpacity="0" />
      </radialGradient>
      <linearGradient id="mlb-shade" x1="0" x2="1" y1="0" y2="0">
        <stop offset="0.55" stopColor="#5B4038" stopOpacity="0" />
        <stop offset="1" stopColor="#5B4038" stopOpacity="0.16" />
      </linearGradient>
    </defs>
  );
}

/** Shared gradients. Rendered once by <ArtDefs/> near the root of the app. */
export function ArtDefs() {
  return (
    <svg width="0" height="0" style={{ position: 'absolute' }} aria-hidden="true" focusable="false">
      <ArtGradients />
    </svg>
  );
}

const Shadow = ({ rx = 30 }: { rx?: number }) => <ellipse cx="50" cy="91" rx={rx} ry="4.5" fill="url(#mlb-shadow)" />;
const Hl = (p: { cx: number; cy: number; rx: number; ry: number }) => <ellipse {...p} fill="url(#mlb-hl)" />;

const art: Record<string, () => ReactNode> = {
  matcha: () => (
    <>
      <Shadow rx={24} />
      <path d="M33.6 72 L66.4 72 L65 88 Q50 92 35 88 Z" fill="#F1B8C2" />
      <circle cx="42" cy="80" r="2.4" fill="#D6697E" />
      <circle cx="55" cy="84" r="2" fill="#D6697E" />
      <circle cx="60" cy="77" r="1.8" fill="#D6697E" />
      <path d="M32.2 50 L67.8 50 L66.4 72 L33.6 72 Z" fill="#FFF6EC" />
      <path d="M30.6 36 L69.4 36 L67.8 50 L32.2 50 Z" fill="#A9BE80" />
      <path d="M30.6 36 Q40 41 50 38 Q60 35 69.4 40 L67.8 50 L32.2 50 Z" fill="#BFD199" opacity="0.7" />
      <rect x="54" y="6" width="5" height="40" rx="2.5" fill="#E8B4BA" transform="rotate(12 56 30)" />
      <path d="M30 32 L70 32 L65 88 Q50 92 35 88 Z" fill="url(#mlb-shade)" stroke="#E9DCD0" strokeWidth="1.5" />
      <path d="M28 32 Q50 14 72 32 Z" fill="#fff" opacity="0.75" />
      <ellipse cx="50" cy="32" rx="22" ry="3.6" fill="#FFFDF8" stroke="#E9DCD0" />
      <Hl cx={40} cy={56} rx={6} ry={22} />
    </>
  ),
  perfume: () => (
    <>
      <Shadow rx={26} />
      <rect x="26" y="40" width="48" height="48" rx="13" fill="#F2C9CF" />
      <path d="M26 62 L74 62 L74 75 Q74 88 61 88 L39 88 Q26 88 26 75 Z" fill="#E8A9B4" />
      <rect x="38" y="58" width="24" height="12" rx="3" fill="#FFF8EE" />
      <rect x="43" y="63" width="14" height="2" rx="1" fill="#A77D64" />
      <rect x="45" y="34" width="10" height="7" fill="#E7CBA0" />
      <rect x="39" y="18" width="22" height="18" rx="5" fill="#D9B06A" />
      <rect x="39" y="18" width="22" height="18" rx="5" fill="url(#mlb-shade)" />
      <rect x="26" y="40" width="48" height="48" rx="13" fill="url(#mlb-shade)" />
      <Hl cx={36} cy={52} rx={7} ry={14} />
      <Hl cx={45} cy={23} rx={4} ry={5} />
    </>
  ),
  lipstick: () => (
    <>
      <Shadow rx={18} />
      <rect x="37" y="57" width="26" height="33" rx="5" fill="#D9B06A" />
      <rect x="35" y="51" width="30" height="9" rx="3" fill="#C99A55" />
      <path d="M40 52 L40 31 Q40 22 50 17 Q57 20 60 26 L60 52 Z" fill="#C95A6E" />
      <path d="M40 52 L40 31 Q40 22 50 17 Q57 20 60 26 L60 52 Z" fill="url(#mlb-shade)" />
      <rect x="37" y="57" width="26" height="33" rx="5" fill="url(#mlb-shade)" />
      <Hl cx={44} cy={34} rx={3.5} ry={10} />
      <Hl cx={43} cy={70} rx={4} ry={12} />
    </>
  ),
  handbag: () => (
    <>
      <Shadow rx={30} />
      <path d="M36 44 Q36 16 50 16 Q64 16 64 44" fill="none" stroke="#D68C9B" strokeWidth="5" strokeLinecap="round" />
      <path d="M22 48 Q22 41 29 41 L71 41 Q78 41 78 48 L76 83 Q76 90 69 90 L31 90 Q24 90 24 83 Z" fill="#EDB5BE" />
      <path d="M22 48 Q22 41 29 41 L71 41 Q78 41 78 48 L78 50 Q50 70 22 50 Z" fill="#E3A2AD" />
      <circle cx="50" cy="59" r="4.2" fill="#D9B06A" />
      <path d="M22 48 Q22 41 29 41 L71 41 Q78 41 78 48 L76 83 Q76 90 69 90 L31 90 Q24 90 24 83 Z" fill="url(#mlb-shade)" />
      <Hl cx={34} cy={70} rx={8} ry={12} />
    </>
  ),
  croissant: () => (
    <>
      <Shadow rx={34} />
      <path d="M12 74 Q16 60 26 58 Q28 68 22 78 Q16 80 12 74 Z" fill="#D9974C" />
      <path d="M88 74 Q84 60 74 58 Q72 68 78 78 Q84 80 88 74 Z" fill="#D9974C" />
      <path d="M22 76 Q26 50 38 46 Q44 62 38 80 Q28 82 22 76 Z" fill="#E4AA5E" />
      <path d="M78 76 Q74 50 62 46 Q56 62 62 80 Q72 82 78 76 Z" fill="#E4AA5E" />
      <path d="M36 80 Q36 44 50 40 Q64 44 64 80 Q50 84 36 80 Z" fill="#EDB86B" />
      <path d="M42 50 Q50 47 58 50 M40 62 Q50 58 60 62 M40 72 Q50 69 60 72" fill="none" stroke="#C47F3A" strokeWidth="1.6" strokeLinecap="round" />
      <Hl cx={46} cy={52} rx={7} ry={9} />
    </>
  ),
  tulips: () => (
    <>
      <Shadow rx={24} />
      <path d="M50 64 Q48 40 38 30 M50 64 Q50 36 50 26 M50 64 Q54 42 63 31" fill="none" stroke="#8FA36C" strokeWidth="2.6" strokeLinecap="round" />
      <path d="M44 62 Q32 50 34 40 Q44 46 48 60 Z" fill="#A9BE80" />
      <path d="M56 62 Q68 52 68 42 Q58 48 52 60 Z" fill="#A9BE80" />
      <path d="M31 30 Q30 18 34 14 L38 19 L42 14 Q46 19 45 30 Q38 35 31 30 Z" fill="#E8A0AE" />
      <path d="M43 25 Q42 12 46 8 L50 13 L54 8 Q58 12 57 25 Q50 30 43 25 Z" fill="#D68C9B" />
      <path d="M56 30 Q55 19 59 15 L63 20 L67 15 Q71 19 70 30 Q63 35 56 30 Z" fill="#F1BFC8" />
      <path d="M32 66 L68 66 L64 89 Q50 93 36 89 Z" fill="#D9A08A" />
      <rect x="29" y="61" width="42" height="8" rx="3" fill="#E4B29D" />
      <path d="M29 61 L71 61 L64 89 Q50 93 36 89 Z" fill="url(#mlb-shade)" />
      <Hl cx={39} cy={74} rx={4} ry={8} />
    </>
  ),
  books: () => (
    <>
      <Shadow rx={32} />
      <g transform="rotate(-3 50 80)">
        <rect x="20" y="74" width="62" height="14" rx="3" fill="#BBC6A8" />
        <rect x="76" y="76" width="4" height="10" fill="#FFF8EE" />
      </g>
      <g transform="rotate(4 50 64)">
        <rect x="24" y="59" width="54" height="14" rx="3" fill="#E8B4BA" />
        <rect x="72" y="61" width="4" height="10" fill="#FFF8EE" />
        <rect x="32" y="64" width="18" height="2.4" rx="1.2" fill="#FFF8EE" opacity="0.8" />
      </g>
      <g transform="rotate(-2 50 50)">
        <rect x="28" y="44" width="46" height="14" rx="3" fill="#F7E5AC" />
        <rect x="68" y="46" width="4" height="10" fill="#FFF8EE" />
        <rect x="34" y="49" width="16" height="2.4" rx="1.2" fill="#A77D64" opacity="0.6" />
      </g>
      <Hl cx={38} cy={50} rx={8} ry={4} />
    </>
  ),
  ring: () => (
    <>
      <Shadow rx={30} />
      <path d="M24 56 L24 34 Q24 28 30 28 L70 28 Q76 28 76 34 L76 56 Z" fill="#C77C8C" />
      <path d="M30 54 L30 36 Q30 33 33 33 L67 33 Q70 33 70 36 L70 54 Z" fill="#E7B6C0" />
      <rect x="22" y="54" width="56" height="34" rx="6" fill="#D68C9B" />
      <ellipse cx="50" cy="57" rx="22" ry="6" fill="#F1D3D9" />
      <circle cx="50" cy="48" r="9" fill="none" stroke="#D9B06A" strokeWidth="4" />
      <path d="M45 39 L50 33 L55 39 L50 43 Z" fill="#F4F1FF" stroke="#E2DCF2" strokeWidth="0.8" />
      <rect x="22" y="54" width="56" height="34" rx="6" fill="url(#mlb-shade)" />
      <Hl cx={34} cy={68} rx={7} ry={9} />
      <Hl cx={47} cy={36} rx={2} ry={2.5} />
    </>
  ),
  postcard: () => (
    <>
      <Shadow rx={34} />
      <g transform="rotate(-6 50 58)">
        <rect x="14" y="32" width="72" height="50" rx="4" fill="#FFF8EE" />
        <rect x="19" y="37" width="44" height="40" rx="2" fill="#D9E4EA" />
        <circle cx="50" cy="50" r="6" fill="#F7E5AC" />
        <path d="M19 60 Q30 56 41 60 Q52 64 63 60 L63 77 L19 77 Z" fill="#9CC3D0" />
        <path d="M19 68 Q30 64 41 68 Q52 72 63 68 L63 77 L19 77 Z" fill="#86B1BF" />
        <rect x="68" y="38" width="13" height="15" rx="1.5" fill="#D68C9B" />
        <rect x="70.5" y="40.5" width="8" height="10" rx="1" fill="#F2C9CF" />
        <rect x="67" y="60" width="14" height="1.8" rx="0.9" fill="#A77D64" opacity="0.5" />
        <rect x="67" y="65" width="14" height="1.8" rx="0.9" fill="#A77D64" opacity="0.5" />
        <rect x="67" y="70" width="10" height="1.8" rx="0.9" fill="#A77D64" opacity="0.5" />
        <rect x="14" y="32" width="72" height="50" rx="4" fill="url(#mlb-shade)" />
      </g>
      <Hl cx={30} cy={44} rx={8} ry={6} />
    </>
  ),
  giftbox: () => (
    <>
      <Shadow rx={30} />
      <rect x="24" y="48" width="52" height="40" rx="5" fill="#F2D4D9" />
      <rect x="46" y="48" width="8" height="40" fill="#D68C9B" />
      <rect x="20" y="38" width="60" height="14" rx="4" fill="#E8B4BA" />
      <rect x="46" y="38" width="8" height="14" fill="#C97A8B" />
      <path d="M50 38 Q36 22 32 32 Q32 40 50 38 Z" fill="#D68C9B" />
      <path d="M50 38 Q64 22 68 32 Q68 40 50 38 Z" fill="#D68C9B" />
      <circle cx="50" cy="37" r="4" fill="#C97A8B" />
      <rect x="20" y="38" width="60" height="50" rx="5" fill="url(#mlb-shade)" />
      <Hl cx={33} cy={64} rx={6} ry={12} />
    </>
  ),
};

export const SAMPLE_ASSET_IDS = Object.keys(art);

export function SampleArt({ assetId, title }: { assetId: string; title?: string }) {
  const draw = art[assetId];
  return (
    <svg viewBox="0 0 100 100" role="img" aria-label={title ?? assetId} className="art-svg">
      {draw ? draw() : <circle cx="50" cy="55" r="26" fill="#F2D4D9" />}
    </svg>
  );
}

/** A self-contained SVG (gradients included), for turning into an image for exports. */
export function SampleArtStandalone({ assetId, size = 512 }: { assetId: string; size?: number }) {
  const draw = art[assetId];
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" width={size} height={size}>
      <ArtGradients />
      {draw ? draw() : <circle cx="50" cy="55" r="26" fill="#F2D4D9" />}
    </svg>
  );
}
