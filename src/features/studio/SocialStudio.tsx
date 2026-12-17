// Stage 7: Social Studio. Turn your treasures into a post or story, then share or save it.

import { useEffect, useMemo, useRef, useState } from 'react';
import { useStore } from '../../state/AppStore';
import { layoutById } from '../../domain/themes';
import { Chip } from '../../ui/components/Button';
import { Icon } from '../../ui/components/Icon';
import { MiniatureImage } from '../../ui/components/MiniatureImage';
import { boutiqueImages, collectibleImage } from './images';
import {
  BACKGROUNDS,
  FORMATS,
  TEMPLATES,
  renderComposition,
} from './render';
import type { BackgroundId, BoutiqueScene, Composition, FormatId, StudioItem, TemplateId } from './render';

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

const defaultTitle = (t: TemplateId): string => {
  if (t === 'favorites') return `My ${MONTHS[new Date().getMonth()]} favorites`;
  if (t === 'boutique') return 'My little boutique';
  return 'Little things that made me happy';
};

const defaultSubtitle = (t: TemplateId): string => {
  const d = new Date();
  if (t === 'favorites') return `${MONTHS[d.getMonth()]} ${d.getFullYear()}`;
  if (t === 'boutique') return 'my personality, in a little world';
  return '';
};

export function SocialStudio() {
  const { state, actions } = useStore();
  const canvas = useRef<HTMLCanvasElement | null>(null);

  const [template, setTemplate] = useState<TemplateId>('favorites');
  const [format, setFormat] = useState<FormatId>('story');
  const [title, setTitle] = useState(defaultTitle('favorites'));
  const [titleEdited, setTitleEdited] = useState(false);
  const [background, setBackground] = useState<BackgroundId>('ivory');
  const [showNames, setShowNames] = useState(true);
  const [signature, setSignature] = useState(true);
  const [busy, setBusy] = useState(false);
  const [ready, setReady] = useState(false);

  // Default picks: favourites first, then the newest.
  const ordered = useMemo(
    () => [...state.collectibles].sort((a, b) => Number(b.favorite) - Number(a.favorite)),
    [state.collectibles],
  );
  const [picked, setPicked] = useState<string[]>(() => ordered.slice(0, 6).map((c) => c.id));

  const max = TEMPLATES[template].maxItems;
  const chosen = picked.filter((id) => state.collectibles.some((c) => c.id === id)).slice(0, max || undefined);

  const composition: Composition = {
    template,
    format,
    title,
    subtitle: defaultSubtitle(template),
    background,
    showNames,
    signature,
  };

  const chooseTemplate = (t: TemplateId) => {
    setTemplate(t);
    if (!titleEdited) setTitle(defaultTitle(t));
    if (t === 'happy' && picked.length < 5) setPicked(ordered.slice(0, 7).map((c) => c.id));
  };

  const toggle = (id: string) => {
    setPicked((list) => {
      if (list.includes(id)) return list.filter((x) => x !== id);
      if (max && list.length >= max) {
        actions.toast(`This template holds up to ${max} items.`);
        return list;
      }
      return [...list, id];
    });
  };

  // Redraw whenever anything changes. Images are cached after the first load.
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const el = canvas.current;
      if (!el) return;
      const toItem = async (id: string): Promise<StudioItem | null> => {
        const c = state.collectibles.find((x) => x.id === id);
        if (!c) return null;
        return { id, name: c.name, image: await collectibleImage(c), isPhoto: c.artSource === 'photo-cutout' };
      };
      let items: StudioItem[] = [];
      let scene: BoutiqueScene | null = null;
      if (template === 'boutique' && state.room) {
        const placedIds = state.room.placements.map((p) => p.collectibleId);
        const [imgs, list] = await Promise.all([
          boutiqueImages(state.room, state.profile?.boutiqueName ?? ''),
          Promise.all(placedIds.map(toItem)),
        ]);
        const map = new Map<string, StudioItem>();
        for (const it of list) if (it) map.set(it.id, it);
        scene = { ...imgs, room: state.room, layout: layoutById(state.room.layoutId), items: map };
      } else {
        items = (await Promise.all(chosen.map(toItem))).filter((x): x is StudioItem => Boolean(x));
      }
      if (cancelled) return;
      renderComposition(el, composition, items, scene);
      setReady(true);
    })().catch((err) => {
      console.error(err);
      if (!cancelled) actions.toast('The preview could not be drawn.');
    });
    return () => {
      cancelled = true;
    };
    // composition fields are listed individually
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [template, format, title, background, showNames, signature, chosen.join('|'), state.collectibles, state.room, state.profile?.boutiqueName]);

  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prev;
    };
  }, []);

  const exportImage = async () => {
    const el = canvas.current;
    if (!el) return;
    setBusy(true);
    try {
      const blob = await new Promise<Blob | null>((resolve) => el.toBlob(resolve, 'image/png'));
      if (!blob) throw new Error('no blob');
      const { width, height } = FORMATS[format];
      const file = new File([blob], `my-life-boutique-${template}-${width}x${height}.png`, { type: 'image/png' });
      const nav = navigator as Navigator & { canShare?: (d: { files: File[] }) => boolean };
      if (nav.share && nav.canShare?.({ files: [file] })) {
        try {
          await nav.share({ files: [file], title: title });
          return;
        } catch (err) {
          if (err instanceof DOMException && err.name === 'AbortError') return; // user closed the share sheet
          // otherwise fall through to a download
        }
      }
      const url = URL.createObjectURL(file);
      const a = document.createElement('a');
      a.href = url;
      a.download = file.name;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 2000);
      actions.toast('Your image is downloading.');
    } catch {
      actions.toast('The image could not be exported. Please try again.');
    } finally {
      setBusy(false);
    }
  };

  const { width, height } = FORMATS[format];
  const needsItems = template !== 'boutique';
  const nothingToShow = needsItems ? chosen.length === 0 : (state.room?.placements.length ?? 0) === 0;

  return (
    <div className="studio" role="dialog" aria-modal="true" aria-label="Social Studio">
      <header className="editor-head">
        <button type="button" className="btn btn-ghost" onClick={actions.closeSheet}>
          <span>Close</span>
        </button>
        <h2 className="editor-title">Social Studio</h2>
        <button type="button" className="btn btn-primary" onClick={() => void exportImage()} disabled={busy || !ready || nothingToShow}>
          <Icon name="share" size={18} />
          <span>{busy ? 'Preparing…' : 'Share'}</span>
        </button>
      </header>

      <div className="studio-preview">
        <canvas
          ref={canvas}
          width={width}
          height={height}
          className="studio-canvas"
          style={{ aspectRatio: `${width} / ${height}` }}
          role="img"
          aria-label={`Preview: ${title}, ${FORMATS[format].label}`}
        />
        {nothingToShow && (
          <p className="studio-empty">
            {needsItems ? 'Pick at least one treasure below.' : 'Your shelves are empty. Arrange your boutique first.'}
          </p>
        )}
      </div>

      <div className="studio-controls">
        <div className="chips chips-scroll" role="group" aria-label="Template">
          {(Object.keys(TEMPLATES) as TemplateId[]).map((t) => (
            <Chip key={t} label={TEMPLATES[t].label} selected={template === t} onClick={() => chooseTemplate(t)} />
          ))}
        </div>
        <div className="chips" role="group" aria-label="Size">
          {(Object.keys(FORMATS) as FormatId[]).map((f) => (
            <Chip key={f} label={FORMATS[f].label} selected={format === f} onClick={() => setFormat(f)} />
          ))}
        </div>
        <label className="field">
          <span className="field-label">Title</span>
          <input
            className="input"
            value={title}
            maxLength={60}
            onChange={(e) => {
              setTitle(e.target.value);
              setTitleEdited(true);
            }}
          />
        </label>
        <div className="colour-row">
          <span className="field-label">Background</span>
          <div className="colour-options">
            {(Object.keys(BACKGROUNDS) as BackgroundId[]).map((b) => (
              <button
                key={b}
                type="button"
                className={`swatch-sm${background === b ? ' swatch-sm-on' : ''}${b === 'gingham' ? ' swatch-gingham' : ''}`}
                style={{ background: b === 'gingham' ? undefined : BACKGROUNDS[b].swatch }}
                aria-label={`${BACKGROUNDS[b].label} background`}
                aria-pressed={background === b}
                onClick={() => setBackground(b)}
              />
            ))}
          </div>
        </div>
        {needsItems && (
          <div className="field">
            <span className="field-label">
              Treasures · {chosen.length} of up to {max}
            </span>
            <div className="pick-grid">
              {ordered.map((c) => {
                const on = chosen.includes(c.id);
                return (
                  <button
                    key={c.id}
                    type="button"
                    className={`pick${on ? ' pick-on' : ''}`}
                    aria-pressed={on}
                    aria-label={c.name}
                    onClick={() => toggle(c.id)}
                  >
                    <MiniatureImage item={c} badge={false} />
                    {on && <span className="pick-tick" aria-hidden="true">{chosen.indexOf(c.id) + 1}</span>}
                  </button>
                );
              })}
            </div>
          </div>
        )}
        <label className="toggle-row">
          <input type="checkbox" checked={showNames} onChange={(e) => setShowNames(e.target.checked)} disabled={!needsItems} />
          <span>
            <strong>Show names</strong>
          </span>
        </label>
        <label className="toggle-row">
          <input type="checkbox" checked={signature} onChange={(e) => setSignature(e.target.checked)} />
          <span>
            <strong>Small “made with My Life Boutique” line</strong>
            <span className="muted">Optional. Photos appear as your framed crops; hidden photo data is never included.</span>
          </span>
        </label>
        <p className="fineprint">
          {width} × {height} px PNG. On iPhone, Share lets you save it to Photos or post it straight to Instagram.
        </p>
      </div>
    </div>
  );
}
