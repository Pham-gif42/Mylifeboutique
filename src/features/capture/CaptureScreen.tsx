// Stage 4: capture a real object.
// 1 choose a photo → 2 frame it → 3 preview the collectible → 4 add the memory → save.
// Everything happens on the device. The real clay transformation arrives with AI in Stage 5;
// until then the collectible is a clearly labelled framed photo ("photo cutout").

import { useEffect, useRef, useState } from 'react';
import type { CategoryId } from '../../domain/types';
import { CATEGORIES } from '../../domain/categories';
import { todayLocal } from '../../domain/ids';
import { cropSquare, downscale, loadImage } from '../../data/imageProcessing';
import type { CropRect, EncodedImage, LoadedImage } from '../../data/imageProcessing';
import { useStore } from '../../state/AppStore';
import { Button, Chip } from '../../ui/components/Button';
import { Icon } from '../../ui/components/Icon';
import { SampleArt } from '../../assets/sampleArt';
import { CropFrame } from './CropFrame';
import { MiniatureMaker } from '../ai/MiniatureMaker';
import { aiAvailable } from '../../services/ai';

type Step = 'choose' | 'frame' | 'preview' | 'details';
const STEP_NUMBER: Record<Step, number> = { choose: 1, frame: 2, preview: 3, details: 4 };
const STEP_TITLE: Record<Step, string> = {
  choose: 'Choose a photo',
  frame: 'Frame your object',
  preview: 'Your tiny treasure',
  details: 'Add the memory',
};

export function CaptureScreen() {
  const { state, actions } = useStore();
  const [step, setStep] = useState<Step>('choose');
  const [image, setImage] = useState<LoadedImage | null>(null);
  const [crop, setCrop] = useState<CropRect | null>(null);
  const [framed, setFramed] = useState<{ img: EncodedImage; url: string } | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [style, setStyle] = useState<'cutout' | 'clay'>('cutout');
  const [aiResult, setAiResult] = useState<{ img: EncodedImage; url: string } | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [name, setName] = useState('');
  const [category, setCategory] = useState<CategoryId>(state.profile?.interests[0] ?? 'memories');
  const [date, setDate] = useState(todayLocal());
  const [notes, setNotes] = useState('');
  const [place, setPlace] = useState('');
  const [favorite, setFavorite] = useState(false);
  const [onShelf, setOnShelf] = useState(true);

  const cameraInput = useRef<HTMLInputElement | null>(null);
  const libraryInput = useRef<HTMLInputElement | null>(null);

  // Release temporary image URLs when they are replaced or the screen closes.
  useEffect(() => () => image?.release(), [image]);
  useEffect(() => () => {
    if (framed) URL.revokeObjectURL(framed.url);
  }, [framed]);
  useEffect(() => () => {
    if (aiResult) URL.revokeObjectURL(aiResult.url);
  }, [aiResult]);

  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, [step]);

  const startOver = () => {
    setImage(null);
    setFramed(null);
    setAiResult(null);
    setStyle('cutout');
    setCrop(null);
    setError(null);
    setName('');
    setNotes('');
    setPlace('');
    setFavorite(false);
    setDate(todayLocal());
    setStep('choose');
  };

  const onFile = async (file: File | undefined) => {
    if (!file) return;
    setError(null);
    setBusy('Opening your photo…');
    try {
      const loaded = await loadImage(file);
      setImage(loaded);
      setStep('frame');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'This photo could not be opened.');
    } finally {
      setBusy(null);
      if (cameraInput.current) cameraInput.current.value = '';
      if (libraryInput.current) libraryInput.current.value = '';
    }
  };

  const confirmFrame = async () => {
    if (!image || !crop) return;
    setBusy('Preparing your treasure…');
    setError(null);
    try {
      const img = await cropSquare(image, crop);
      setFramed({ img, url: URL.createObjectURL(img.blob) });
      setAiResult(null);
      setStep('preview');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not prepare the photo.');
    } finally {
      setBusy(null);
    }
  };

  const save = async () => {
    if (!image || !framed) return;
    setBusy('Saving…');
    setError(null);
    try {
      const original = await downscale(image);
      const id = await actions.addCollectible({
        name,
        category,
        collectedOn: date || todayLocal(),
        notes,
        locationLabel: place,
        original,
        framed: framed.img,
        ai: style === 'clay' && aiResult ? aiResult.img : null,
        favorite,
        place: onShelf,
      });
      if (id) {
        startOver();
        actions.go('home');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save the photo.');
    } finally {
      setBusy(null);
    }
  };

  return (
    <main className="screen capture">
      <header className="screen-head">
        <p className="eyebrow">
          Step {STEP_NUMBER[step]} of 4
        </p>
        <h1 className="display">{STEP_TITLE[step]}</h1>
      </header>

      {error && (
        <p className="notice notice-error" role="alert">
          {error}
        </p>
      )}

      {step === 'choose' && (
        <>
          <div className="capture-hero">
            <div className="capture-photo" aria-hidden="true">
              <Icon name="capture" size={34} />
            </div>
            <span className="capture-arrow" aria-hidden="true">→</span>
            <div className="capture-mini">
              <SampleArt assetId="matcha" title="Example miniature (sample art)" />
              <span className="badge-sample">Sample</span>
            </div>
          </div>
          <p className="muted">Photograph something you love: a drink, a perfume, a gift, a souvenir. One object works best, on a plain background.</p>
          <div className="stack">
            <label className={`btn btn-primary btn-block file-btn${busy ? ' is-busy' : ''}`}>
              <Icon name="capture" size={18} />
              <span>Take a photo</span>
              <input
                ref={cameraInput}
                type="file"
                accept="image/*"
                capture="environment"
                onChange={(e) => void onFile(e.target.files?.[0])}
                disabled={Boolean(busy)}
              />
            </label>
            <label className={`btn btn-secondary btn-block file-btn${busy ? ' is-busy' : ''}`}>
              <Icon name="collections" size={18} />
              <span>Choose from my photos</span>
              <input
                ref={libraryInput}
                type="file"
                accept="image/*"
                onChange={(e) => void onFile(e.target.files?.[0])}
                disabled={Boolean(busy)}
                aria-label="Choose from my photos"
              />
            </label>
          </div>
          <p className="fineprint">Your photo stays on this device. Hidden photo data, such as GPS location, is removed when it is saved.</p>
        </>
      )}

      {step === 'frame' && image && (
        <>
          <p className="muted small">Drag to move. Pinch or use the slider to zoom. Keep your object in the middle.</p>
          <CropFrame image={image} onChange={setCrop} />
          <div className="row row-end">
            <Button variant="ghost" onClick={startOver}>Choose another</Button>
            <Button onClick={() => void confirmFrame()} disabled={Boolean(busy)}>
              Next
            </Button>
          </div>
        </>
      )}

      {step === 'preview' && image && framed && (
        <>
          <div className="compare">
            <figure>
              <img src={image.url} alt="Your original photo" className="compare-photo" />
              <figcaption>Original</figcaption>
            </figure>
            <figure>
              <div className="compare-result pop" key={style === 'clay' && aiResult ? aiResult.url : framed.url}>
                {style === 'clay' && aiResult ? (
                  <img src={aiResult.url} alt="Your clay miniature" className="ai-result reveal" />
                ) : (
                  <>
                    <div className="cutout">
                      <img src={framed.url} alt="Your framed treasure" />
                    </div>
                    <span className="badge-sample">Photo</span>
                  </>
                )}
              </div>
              <figcaption>On your shelf</figcaption>
            </figure>
          </div>

          <fieldset className="field">
            <legend className="field-label">Style</legend>
            <div className="styles">
              <button type="button" className={`style-card${style === 'cutout' ? ' style-on' : ''}`} aria-pressed={style === 'cutout'} onClick={() => setStyle('cutout')}>
                <strong>Photo cutout</strong>
                <span className="muted small">Your framed photo, ready now</span>
              </button>
              {aiAvailable() ? (
                <button type="button" className={`style-card${style === 'clay' ? ' style-on' : ''}`} aria-pressed={style === 'clay'} onClick={() => setStyle('clay')}>
                  <strong>Clay miniature</strong>
                  <span className="muted small">Made with AI from your photo</span>
                </button>
              ) : (
                <div className="style-card style-off" aria-disabled="true">
                  <strong>Clay miniature</strong>
                  <span className="muted small">Not connected yet</span>
                </div>
              )}
            </div>
          </fieldset>

          {style === 'clay' && aiAvailable() && (
            <MiniatureMaker
              key={framed.url}
              label={aiResult ? 'Try another version' : 'Make my clay miniature'}
              getFramed={async () => framed.img.blob}
              onResult={(img) => setAiResult({ img, url: URL.createObjectURL(img.blob) })}
            />
          )}

          <div className="row row-end">
            <Button variant="ghost" onClick={() => setStep('frame')}>Back</Button>
            <Button onClick={() => setStep('details')} disabled={style === 'clay' && !aiResult}>
              Next
            </Button>
          </div>
        </>
      )}

      {step === 'details' && framed && (
        <form
          className="stack"
          onSubmit={(e) => {
            e.preventDefault();
            void save();
          }}
        >
          <div className="details-thumb">
            {style === 'clay' && aiResult ? (
              <img src={aiResult.url} alt="" className="ai-result" />
            ) : (
              <div className="cutout">
                <img src={framed.url} alt="" />
              </div>
            )}
          </div>
          <label className="field">
            <span className="field-label">Name</span>
            <input className="input" value={name} maxLength={60} placeholder="e.g. Strawberry matcha latte" onChange={(e) => setName(e.target.value)} />
          </label>
          <fieldset className="field">
            <legend className="field-label">Category</legend>
            <div className="chips">
              {CATEGORIES.map((c) => (
                <Chip key={c.id} label={c.label} selected={category === c.id} onClick={() => setCategory(c.id)} />
              ))}
            </div>
          </fieldset>
          <label className="field">
            <span className="field-label">Date</span>
            <input className="input" type="date" value={date} max={todayLocal()} onChange={(e) => setDate(e.target.value)} />
          </label>
          <label className="field">
            <span className="field-label">Your memory (optional)</span>
            <textarea className="input" rows={3} value={notes} maxLength={500} placeholder="What makes it special?" onChange={(e) => setNotes(e.target.value)} />
          </label>
          <label className="field">
            <span className="field-label">Place (optional)</span>
            <input className="input" value={place} maxLength={60} placeholder="e.g. a little café in Hanoi" onChange={(e) => setPlace(e.target.value)} />
          </label>
          <label className="toggle-row">
            <input type="checkbox" checked={onShelf} onChange={(e) => setOnShelf(e.target.checked)} />
            <span>
              <strong>Put it on a shelf</strong>
              <span className="muted">It goes to the first free spot. You can move it with Arrange.</span>
            </span>
          </label>
          <label className="toggle-row">
            <input type="checkbox" checked={favorite} onChange={(e) => setFavorite(e.target.checked)} />
            <span>
              <strong>Favourite</strong>
            </span>
          </label>
          <Button type="submit" block disabled={Boolean(busy)}>
            {busy ?? 'Save treasure'}
          </Button>
          <Button variant="ghost" block onClick={() => setStep('preview')}>
            Back
          </Button>
        </form>
      )}

      {busy && step !== 'details' && (
        <p className="muted small" role="status">
          {busy}
        </p>
      )}
      {step !== 'choose' && (
        <button type="button" className="link" onClick={startOver}>
          Start over
        </button>
      )}
    </main>
  );
}
