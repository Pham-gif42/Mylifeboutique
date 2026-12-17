// The miniature boutique, drawn as separate layers:
// 1 background, 2 architecture, 3 furniture, 4 slots, 5 collectibles, 6 foreground decor, 7 hotspots.
// Every collectible is its own element, so it stays tappable and can move independently.

import type { BoutiqueRoom, Collectible } from '../../domain/types';
import { layoutById } from '../../domain/themes';
import { MiniatureImage } from '../../ui/components/MiniatureImage';

const SHELF_COLORS = { oak: '#D9B48F', cream: '#F1E4D1' } as const;

function Architecture({ room, name }: { room: BoutiqueRoom; name: string }) {
  const { wall, floor, awning, shelf } = room.furniture;
  const board = SHELF_COLORS[shelf];
  const stripes = Array.from({ length: 10 }, (_, i) => i);
  return (
    <svg viewBox="0 0 400 500" className="stage-svg" aria-hidden="true" preserveAspectRatio="xMidYMid meet">
      {/* 1 background */}
      <rect x="0" y="0" width="400" height="500" fill="none" />
      <ellipse cx="200" cy="492" rx="190" ry="8" fill="url(#mlb-shadow)" />

      {/* 2 architecture: facade */}
      <rect x="14" y="52" width="372" height="438" rx="20" fill="#FBF3EA" stroke="#E7D6C6" strokeWidth="2" />
      <rect x="38" y="118" width="324" height="352" rx="10" fill={wall} />
      <rect x="38" y="436" width="324" height="34" fill={floor} />
      <path d="M38 436 H362" stroke="rgba(91,64,56,0.12)" strokeWidth="2" />
      {/* soft light from the upper left */}
      <rect x="38" y="118" width="324" height="352" rx="10" fill="url(#mlb-hl)" opacity="0.55" />
      <rect x="38" y="118" width="324" height="352" rx="10" fill="none" stroke="#E7D6C6" strokeWidth="6" />

      {/* awning */}
      <g>
        <rect x="22" y="70" width="356" height="40" rx="6" fill="#FFFDF8" />
        {stripes.map((i) => (
          <rect key={i} x={22 + i * 35.6} y="70" width="17.8" height="40" fill={awning} />
        ))}
        {stripes.map((i) => (
          <path
            key={`s${i}`}
            d={`M${22 + i * 35.6} 108 a8.9 9 0 0 0 17.8 0 a8.9 9 0 0 0 17.8 0`}
            fill={i % 2 === 0 ? awning : '#FFFDF8'}
          />
        ))}
        <path d="M22 108 H378" stroke="rgba(91,64,56,0.1)" />
        <rect x="22" y="70" width="356" height="40" rx="6" fill="url(#mlb-shade)" opacity="0.3" />
      </g>

      {/* sign board: the name is live text, not part of the image */}
      <g>
        <rect x="92" y="22" width="216" height="44" rx="22" fill="#FFFDF8" stroke="#A77D64" strokeWidth="2" />
        <text
          x="200"
          y="51"
          textAnchor="middle"
          style={{ fontFamily: 'var(--font-display)' }}
          fontSize={name.length > 20 ? 15 : 19}
          fill="#5B4038"
        >
          {name}
        </text>
      </g>

      {/* 3 furniture: three shelves and a display table */}
      {[190, 275, 360].map((y) => (
        <g key={y}>
          <rect x="74" y={y + 8} width="252" height="10" fill="url(#mlb-shadow)" opacity="0.6" />
          <rect x="70" y={y} width="260" height="9" rx="3" fill={board} />
          <rect x="70" y={y} width="260" height="3" rx="1.5" fill="#fff" opacity="0.35" />
          <path d={`M86 ${y + 9} v10 h8 M314 ${y + 9} v10 h-8`} stroke={board} strokeWidth="4" fill="none" />
        </g>
      ))}
      <g>
        <rect x="118" y="452" width="8" height="22" fill={board} />
        <rect x="274" y="452" width="8" height="22" fill={board} />
        <rect x="104" y="442" width="192" height="11" rx="4" fill={board} />
        <rect x="104" y="442" width="192" height="3" rx="1.5" fill="#fff" opacity="0.35" />
      </g>
    </svg>
  );
}

function Foreground() {
  return (
    <svg viewBox="0 0 400 500" className="stage-svg stage-fg" aria-hidden="true">
      {/* potted plant, bottom right */}
      <g>
        <path d="M330 432 q-18 -26 -6 -52 q10 20 6 52z" fill="#A9BE80" />
        <path d="M336 432 q14 -30 30 -40 q-2 24 -30 40z" fill="#BBC6A8" />
        <path d="M333 432 q-2 -36 10 -58 q6 30 -10 58z" fill="#8FA36C" />
        <path d="M316 430 h36 l-4 30 q-14 4 -28 0z" fill="#D9A08A" />
        <rect x="313" y="426" width="42" height="8" rx="3" fill="#E4B29D" />
      </g>
      {/* hanging plant, top left */}
      <g>
        <path d="M66 112 v18" stroke="#A77D64" strokeWidth="1.5" />
        <path d="M54 130 h24 l-3 14 q-9 3 -18 0z" fill="#F2D4D9" />
        <path d="M58 144 q-4 14 2 24 M66 145 q0 16 -2 26 M74 144 q6 12 2 20" stroke="#8FA36C" strokeWidth="2.5" fill="none" strokeLinecap="round" />
      </g>
      {/* little lamp, top right */}
      <g>
        <path d="M334 112 v14" stroke="#A77D64" strokeWidth="1.5" />
        <path d="M322 140 q12 -18 24 0z" fill="#F7E5AC" />
        <circle cx="334" cy="142" r="3" fill="#FFF3C9" />
      </g>
    </svg>
  );
}

export function BoutiqueStage(props: {
  room: BoutiqueRoom;
  boutiqueName: string;
  collectibles: Collectible[];
  onSelect?: (id: string) => void;
}) {
  const { room, boutiqueName, collectibles, onSelect } = props;
  const layout = layoutById(room.layoutId);
  const byId = new Map(collectibles.map((c) => [c.id, c]));

  return (
    <div className="stage" role="group" aria-label={`${boutiqueName}, your miniature boutique`}>
      <Architecture room={room} name={boutiqueName} />
      {/* 4 + 5: slots and the collectibles standing in them */}
      <div className="stage-items">
        {room.placements.map((p) => {
          const slot = layout.slots.find((s) => s.id === p.slotId);
          const item = byId.get(p.collectibleId);
          if (!slot || !item) return null;
          return (
            <button
              key={p.slotId}
              type="button"
              className="stage-item"
              style={{
                left: `${slot.x - slot.size / 2}%`,
                bottom: `${100 - slot.y}%`,
                width: `${slot.size}%`,
                zIndex: slot.z,
              }}
              onClick={() => onSelect?.(item.id)}
              aria-label={`${item.name}${item.artSource === 'sample' ? ' (sample)' : ''}`}
            >
              <MiniatureImage item={item} badge={false} />
            </button>
          );
        })}
      </div>
      {/* 6 foreground decor (7: hotspots are the item buttons above) */}
      <Foreground />
    </div>
  );
}
