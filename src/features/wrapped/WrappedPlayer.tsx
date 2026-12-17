// Stage 8: My Life Wrapped. A story-style recap of one month, built only from real items.

import { useEffect, useMemo, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import type { Collectible } from '../../domain/types';
import { categoryLabel } from '../../domain/categories';
import { formatDate } from '../../domain/ids';
import { buildMonthRecap, monthLabel, monthsWithItems, nextMonthName, recapPages } from '../../domain/wrapped';
import type { RecapPage, YearMonth } from '../../domain/wrapped';
import { useStore } from '../../state/AppStore';
import { Chip } from '../../ui/components/Button';
import { Icon } from '../../ui/components/Icon';
import { MiniatureImage } from '../../ui/components/MiniatureImage';
import { collectibleImage } from '../studio/images';
import { renderWrappedCard } from '../studio/render';
import { shareCanvas } from '../studio/share';

const PAGE_TONE: Record<RecapPage, string> = {
  cover: 'tone-rose',
  category: 'tone-butter',
  favorites: 'tone-blush',
  places: 'tone-sage',
  memories: 'tone-ivory',
  journey: 'tone-butter',
  closing: 'tone-rose',
};

const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

function Minis({ items, max = 6 }: { items: Collectible[]; max?: number }) {
  return (
    <div className="w-minis">
      {items.slice(0, max).map((c, i) => (
        <div key={c.id} className="w-mini" style={{ animationDelay: `${120 + i * 90}ms` }}>
          <MiniatureImage item={c} badge={false} />
        </div>
      ))}
    </div>
  );
}

export function WrappedPlayer() {
  const { state, actions } = useStore();
  const months = useMemo(() => monthsWithItems(state.collectibles), [state.collectibles]);
  const [month, setMonth] = useState<YearMonth | null>(months[0] ?? null);
  const [index, setIndex] = useState(0);
  const [run, setRun] = useState(0); // bump to replay animations
  const [busy, setBusy] = useState(false);
  const touchStart = useRef<number | null>(null);

  const recap = useMemo(() => (month ? buildMonthRecap(state.collectibles, month) : null), [state.collectibles, month]);
  const pages = recap ? recapPages(recap) : [];
  const page = pages[Math.min(index, pages.length - 1)];
  const label = month ? monthLabel(month) : null;

  const go = (i: number) => setIndex(Math.max(0, Math.min(pages.length - 1, i)));
  const next = () => go(index + 1);
  const prev = () => go(index - 1);
  const replay = () => {
    setIndex(0);
    setRun((r) => r + 1);
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight') next();
      if (e.key === 'ArrowLeft') prev();
      if (e.key === 'Escape') actions.closeSheet();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  useEffect(() => {
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, []);

  const share = async () => {
    if (!recap || !label) return;
    setBusy(true);
    try {
      const picks = [...recap.favorites, ...recap.items.filter((c) => !c.favorite)].slice(0, 9);
      const items = await Promise.all(
        picks.map(async (c) => ({ id: c.id, name: c.name, image: await collectibleImage(c), isPhoto: c.artSource === 'photo-cutout' })),
      );
      const canvas = document.createElement('canvas');
      const stats = [plural(recap.count, 'treasure'), recap.favorites.length ? plural(recap.favorites.length, 'favourite') : '', recap.places.length ? plural(recap.places.length, 'place') : '']
        .filter(Boolean)
        .join(' · ');
      renderWrappedCard(canvas, { eyebrow: 'My Life Wrapped', title: `My ${label.month}`, stats, items, signature: true });
      const result = await shareCanvas(canvas, `my-life-wrapped-${recap.month}.png`, `My ${label.full}`);
      if (result === 'downloaded') actions.toast('Your month is downloading as an image.');
      if (result === 'failed') actions.toast('The image could not be made. Please try again.');
    } catch {
      actions.toast('The image could not be made. Please try again.');
    } finally {
      setBusy(false);
    }
  };

  if (!recap || !label || !page) {
    return (
      <div className="wrapped tone-rose" role="dialog" aria-modal="true" aria-label="My Life Wrapped">
        <button type="button" className="w-close" onClick={actions.closeSheet} aria-label="Close">
          <Icon name="close" />
        </button>
        <div className="w-page">
          <p className="display-sm">Nothing to wrap yet</p>
          <p className="muted">Capture a few treasures and your first month will appear here.</p>
        </div>
      </div>
    );
  }

  let body: ReactNode = null;
  if (page === 'cover') {
    body = (
      <>
        <p className="eyebrow">My Life Wrapped</p>
        <h2 className="w-big">Your {label.month}, wrapped</h2>
        <p className="w-lead">
          You collected <strong>{plural(recap.count, 'little treasure')}</strong> on {plural(recap.activeDays, 'day')}.
        </p>
        <Minis items={recap.items} max={6} />
        {recap.sampleCount > 0 && <p className="w-note">Includes {plural(recap.sampleCount, 'sample item')}.</p>}
        {months.length > 1 && (
          <div className="chips w-months" role="group" aria-label="Choose a month">
            {months.map((m) => (
              <Chip
                key={m}
                label={monthLabel(m).full}
                selected={m === month}
                onClick={() => {
                  setMonth(m);
                  setIndex(0);
                  setRun((r) => r + 1);
                }}
              />
            ))}
          </div>
        )}
      </>
    );
  } else if (page === 'category' && recap.topCategory) {
    body = (
      <>
        <p className="eyebrow">Your most collected</p>
        <h2 className="w-big">{categoryLabel(recap.topCategory.id)}</h2>
        <p className="w-lead">
          {plural(recap.topCategory.count, 'treasure')} this month
          {recap.categories.length > 1 ? `, out of ${plural(recap.categories.length, 'category', 'categories')} you explored.` : '.'}
        </p>
        <Minis items={recap.topCategory.items} />
      </>
    );
  } else if (page === 'favorites') {
    body = (
      <>
        <p className="eyebrow">The ones you loved most</p>
        <h2 className="w-big">{plural(recap.favorites.length, 'favourite')}</h2>
        <Minis items={recap.favorites} />
        <p className="w-lead">{recap.favorites.slice(0, 3).map((c) => c.name).join(', ')}{recap.favorites.length > 3 ? '…' : ''}</p>
      </>
    );
  } else if (page === 'places') {
    body = (
      <>
        <p className="eyebrow">Where your treasures came from</p>
        <h2 className="w-big">{plural(recap.places.length, 'place')}</h2>
        <ul className="w-places">
          {recap.places.slice(0, 5).map((p, i) => (
            <li key={p.label} style={{ animationDelay: `${120 + i * 90}ms` }}>
              <Icon name="pin" size={18} />
              <span>{p.label}</span>
              {p.count > 1 && <span className="muted">×{p.count}</span>}
            </li>
          ))}
        </ul>
      </>
    );
  } else if (page === 'memories') {
    body = (
      <>
        <p className="eyebrow">In your own words</p>
        <div className="w-quotes">
          {recap.memories.map((c, i) => (
            <figure key={c.id} className="w-quote" style={{ animationDelay: `${120 + i * 140}ms` }}>
              <blockquote>“{c.notes.trim()}”</blockquote>
              <figcaption>{c.name}</figcaption>
            </figure>
          ))}
        </div>
      </>
    );
  } else if (page === 'journey' && recap.first && recap.last) {
    body = (
      <>
        <p className="eyebrow">Your month, start to finish</p>
        <div className="w-journey">
          <div className="w-end">
            <div className="w-mini">
              <MiniatureImage item={recap.first} badge={false} />
            </div>
            <span className="muted small">First · {formatDate(recap.first.collectedOn)}</span>
            <strong>{recap.first.name}</strong>
          </div>
          <span className="w-dots" aria-hidden="true" />
          <div className="w-end">
            <div className="w-mini">
              <MiniatureImage item={recap.last} badge={false} />
            </div>
            <span className="muted small">Latest · {formatDate(recap.last.collectedOn)}</span>
            <strong>{recap.last.name}</strong>
          </div>
        </div>
      </>
    );
  } else {
    body = (
      <>
        <p className="eyebrow">{label.full}</p>
        <h2 className="w-big">That was your {label.month}</h2>
        <Minis items={recap.items} max={9} />
        <p className="w-lead">See you in {nextMonthName(recap.month)}.</p>
        <div className="w-actions">
          <button type="button" className="btn btn-primary" onClick={() => void share()} disabled={busy}>
            <Icon name="share" size={18} />
            <span>{busy ? 'Preparing…' : 'Share my month'}</span>
          </button>
          <button type="button" className="btn btn-secondary" onClick={replay}>
            <Icon name="reset" size={18} />
            <span>Replay</span>
          </button>
        </div>
      </>
    );
  }

  return (
    <div
      className={`wrapped ${PAGE_TONE[page]}`}
      role="dialog"
      aria-modal="true"
      aria-label={`My Life Wrapped, ${label.full}`}
      onTouchStart={(e) => (touchStart.current = e.touches[0]?.clientX ?? null)}
      onTouchEnd={(e) => {
        const start = touchStart.current;
        const end = e.changedTouches[0]?.clientX;
        touchStart.current = null;
        if (start == null || end == null) return;
        if (end - start < -50) next();
        if (end - start > 50) prev();
      }}
    >
      <div className="w-progress" aria-hidden="true">
        {pages.map((p, i) => (
          <span key={p} className={i <= index ? 'on' : ''} />
        ))}
      </div>
      <button type="button" className="w-close" onClick={actions.closeSheet} aria-label="Close">
        <Icon name="close" />
      </button>

      <section key={`${page}-${run}-${month}`} className="w-page" aria-live="polite">
        {body}
      </section>

      <div className="w-nav">
        <button type="button" className="btn btn-ghost" onClick={prev} disabled={index === 0}>
          <span>Back</span>
        </button>
        <span className="w-count">
          {index + 1} / {pages.length}
        </span>
        <button type="button" className="btn btn-primary" onClick={next} disabled={index >= pages.length - 1}>
          <span>Next</span>
        </button>
      </div>
    </div>
  );
}
