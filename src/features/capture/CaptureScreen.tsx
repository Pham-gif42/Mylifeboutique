// Capture a real belonging and turn it into a realistic 1:12 miniature replica.
// Photo → frame → what is it (type, real size) → isolate (AI) → replica (AI) + likeness check → memory → save.
// Without AI connected, the framed photo is saved and the replica can be made later.

import { useEffect, useRef, useState } from 'react';
import type { CategoryId, ObjectKind } from '../../domain/types';
import { todayLocal } from '../../domain/ids';
import { DEFAULT_SIZES, KIND_LABELS, sceneForKind } from '../../domain/scenes';
import { cropSquare, downscale, loadImage } from '../../data/imageProcessing';
import type { CropRect, EncodedImage, LoadedImage } from '../../data/imageProcessing';
import { useStore } from '../../state/AppStore';
import { Button, Chip } from '../../ui/components/Button';
import { Icon } from '../../ui/components/Icon';
import { CropFrame } from './CropFrame';
import { MiniatureMaker } from '../ai/MiniatureMaker';
import { aiAvailable } from '../../services/ai';
import { checkFidelity, rgbaFromBlob } from '../../services/fidelity';
import type { Fidelity } from '../../services/fidelity';

type Step = 'choose' | 'frame' | 'kind' | 'isolate' | 'replica' | 'details';

const KIND_ORDER: ObjectKind[] = ['dress', 'top', 'outerwear', 'bottoms', 'bag', 'shoes', 'bottle', 'cosmetic', 'book', 'drink', 'food', 'flowers', 'souvenir'];
const KIND_CATEGORY: Record<ObjectKind, CategoryId> = {
  dress: 'fashion', top: 'fashion', outerwear: 'fashion', bottoms: 'fashion', bag: 'fashion', shoes: 'fashion',
  bottle: 'beauty', cosmetic: 'beauty', book: 'books', drink: 'drinks', food: 'food', flowers: 'flowers', souvenir: 'travel',
};
const roomNoun = (k: ObjectKind) => sceneForKind(k)?.noun ?? null;

interface Shot {
  img: EncodedImage;
  url: string;
}
const shot = (img: EncodedImage): Shot => ({ img, url: URL.createObjectURL(img.blob) });

export function CaptureScreen() {
  const { actions } = useStore();
  const ai = aiAvailable();
  const steps: Step[] = ai ? ['choose', 'frame', 'kind', 'isolate', 'replica', 'details'] : ['choose', 'frame', 'kind', 'details'];
  const [step, setStep] = useState<Step>('choose');
  const [image, setImage] = useState<LoadedImage | null>(null);
  const [crop, setCrop] = useState<CropRect | null>(null);
  const [framed, setFramed] = useState<Shot | null>(null);
  const [isolated, setIsolated] = useState<Shot | null>(null);
  const [replica, setReplica] = useState<Shot | null>(null);
  const [fidelity, setFidelity] = useState<Fidelity | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [useCutout, setUseCutout] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [kind, setKind] = useState<ObjectKind>('dress');
  const [heightCm, setHeightCm] = useState(String(DEFAULT_SIZES.dress.heightCm));
  const [widthCm, setWidthCm] = useState(String(DEFAULT_SIZES.dress.widthCm));
  const [sizeEdited, setSizeEdited] = useState(false);
  const [name, setName] = useState('');
  const [date, setDate] = useState(todayLocal());
  const [notes, setNotes] = useState('');
  const [place, setPlace] = useState('');
  const [favorite, setFavorite] = useState(false);

  const cameraInput = useRef<HTMLInputElement | null>(null);
  const libraryInput = useRef<HTMLInputElement | null>(null);

  useEffect(() => () => image?.release(), [image]);
  useEffect(() => () => {
    if (framed) URL.revokeObjectURL(framed.url);
  }, [framed]);
  useEffect(() => () => {
    if (isolated) URL.revokeObjectURL(isolated.url);
  }, [isolated]);
  useEffect(() => () => {
    if (replica) URL.revokeObjectURL(replica.url);
  }, [replica]);
  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, [step]);

  const chooseKind = (k: ObjectKind) => {
    setKind(k);
    if (!sizeEdited) {
      setHeightCm(String(DEFAULT_SIZES[k].heightCm));
      setWidthCm(String(DEFAULT_SIZES[k].widthCm));
    }
  };

  const startOver = () => {
    setImage(null);
    setFramed(null);
    setIsolated(null);
    setReplica(null);
    setFidelity(null);
    setAttempt(0);
    setUseCutout(false);
    setCrop(null);
    setError(null);
    setName('');
    setNotes('');
    setPlace('');
    setFavorite(false);
    setSizeEdited(false);
    setDate(todayLocal());
    setStep('choose');
  };

  const onFile = async (file: File | undefined) => {
    if (!file) return;
    setError(null);
    setBusy('Opening your photo…');
    try {
      setImage(await loadImage(file));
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
    setBusy('Preparing your photo…');
    try {
      setFramed(shot(await cropSquare(image, crop)));
      setIsolated(null);
      setReplica(null);
      setStep('kind');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not prepare the photo.');
    } finally {
      setBusy(null);
    }
  };

  const onReplica = async (img: EncodedImage) => {
    setReplica(shot(img));
    if (!isolated) return;
    try {
      const f = checkFidelity(await rgbaFromBlob(isolated.img.blob), await rgbaFromBlob(img.blob));
      setFidelity(f);
      // One automatic retry when the replica drifts from the real object.
      if (!f.pass && attempt === 0) {
        setAttempt(1);
        setReplica(null);
        actions.toast('That one didn’t look enough like yours. Trying once more…');
      }
    } catch {
      setFidelity(null);
    }
  };

  const save = async () => {
    if (!image || !framed) return;
    setBusy('Saving…');
    try {
      const original = await downscale(image);
      const h = Number(heightCm) || DEFAULT_SIZES[kind].heightCm;
      const w = Number(widthCm) || DEFAULT_SIZES[kind].widthCm;
      const id = await actions.addCollectible({
        name,
        category: KIND_CATEGORY[kind],
        collectedOn: date || todayLocal(),
        notes,
        locationLabel: place,
        original,
        framed: framed.img,
        ai: replica && !useCutout ? replica.img : null,
        isolated: isolated?.img ?? null,
        objectKind: kind,
        realSize: { heightCm: h, widthCm: w, source: sizeEdited ? 'user' : 'default' },
        favorite,
        place: Boolean(replica && !useCutout),
      });
      if (id) {
        startOver();
        actions.go('home');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save.');
    } finally {
      setBusy(null);
    }
  };

  const titles: Record<Step, string> = {
    choose: 'Photograph something you own',
    frame: 'Frame your object',
    kind: 'What is it?',
    isolate: 'Is this the right object?',
    replica: 'Your miniature replica',
    details: 'Add the memory',
  };

  return (
    <main className="screen capture">
      <header className="screen-head">
        <p className="eyebrow">
          Step {steps.indexOf(step) + 1} of {steps.length}
        </p>
        <h1 className="display">{titles[step]}</h1>
      </header>

      {error && (
        <p className="notice notice-error" role="alert">
          {error}
        </p>
      )}

      {step === 'choose' && (
        <>
          <p className="muted">
            A dress, a handbag, a perfume, a lipstick. One object, in good light, works best. It becomes a 1:12 miniature
            replica for your wardrobe or beauty room.
          </p>
          <div className="stack">
            <label className={`btn btn-primary btn-block file-btn${busy ? ' is-busy' : ''}`}>
              <Icon name="capture" size={18} />
              <span>Take a photo</span>
              <input ref={cameraInput} type="file" accept="image/*" capture="environment" onChange={(e) => void onFile(e.target.files?.[0])} disabled={Boolean(busy)} />
            </label>
            <label className={`btn btn-secondary btn-block file-btn${busy ? ' is-busy' : ''}`}>
              <Icon name="collections" size={18} />
              <span>Choose from my photos</span>
              <input ref={libraryInput} type="file" accept="image/*" onChange={(e) => void onFile(e.target.files?.[0])} disabled={Boolean(busy)} aria-label="Choose from my photos" />
            </label>
          </div>
          <p className="fineprint">Your photo stays on this device until you choose to make a replica. Hidden photo data, such as GPS location, is removed.</p>
        </>
      )}

      {step === 'frame' && image && (
        <>
          <p className="muted small">Drag to move. Pinch or use the slider to zoom. Keep the whole object inside the frame.</p>
          <CropFrame image={image} onChange={setCrop} />
          <div className="row row-end">
            <Button variant="ghost" onClick={startOver}>Choose another</Button>
            <Button onClick={() => void confirmFrame()} disabled={Boolean(busy)}>Next</Button>
          </div>
        </>
      )}

      {step === 'kind' && framed && (
        <>
          <div className="details-thumb">
            <img src={framed.url} alt="Your framed photo" className="framed-thumb" />
          </div>
          <fieldset className="field">
            <legend className="field-label">Type</legend>
            <div className="chips">
              {KIND_ORDER.map((k) => (
                <Chip key={k} label={KIND_LABELS[k]} selected={kind === k} onClick={() => chooseKind(k)} />
              ))}
            </div>
          </fieldset>
          <fieldset className="field">
            <legend className="field-label">Real size, so everything stays to scale</legend>
            <div className="size-row">
              <label>
                <span className="muted small">Height</span>
                <input className="input" inputMode="decimal" value={heightCm} onChange={(e) => { setHeightCm(e.target.value); setSizeEdited(true); }} aria-label="Height in centimetres" />
                <span className="muted small">cm</span>
              </label>
              <label>
                <span className="muted small">Width</span>
                <input className="input" inputMode="decimal" value={widthCm} onChange={(e) => { setWidthCm(e.target.value); setSizeEdited(true); }} aria-label="Width in centimetres" />
                <span className="muted small">cm</span>
              </label>
            </div>
            <p className="muted small">
              Shown at 1:12, like a dollhouse. {roomNoun(kind) ? `This goes in your ${roomNoun(kind)}.` : 'Rooms for this type are coming; it waits in your collection.'}
            </p>
          </fieldset>
          {!ai && (
            <p className="notice">
              Replicas need AI, which isn’t connected yet. Your framed photo is saved now, and you can make the replica from
              the item later.
            </p>
          )}
          <div className="row row-end">
            <Button variant="ghost" onClick={() => setStep('frame')}>Back</Button>
            <Button onClick={() => setStep(ai ? 'isolate' : 'details')}>Next</Button>
          </div>
        </>
      )}

      {step === 'isolate' && framed && (
        <>
          {!isolated ? (
            <>
              <div className="details-thumb">
                <img src={framed.url} alt="Your framed photo" className="framed-thumb" />
              </div>
              <MiniatureMaker
                key={framed.url}
                autoStart
                step={{ mode: 'isolate' }}
                label="Find my object"
                workingText="Finding your object in the photo…"
                getInput={async () => framed.img.blob}
                onResult={(img) => setIsolated(shot(img))}
              />
            </>
          ) : (
            <>
              <div className="cutout-check">
                <img src={isolated.url} alt="Your object, cut out from the photo" />
              </div>
              <p className="muted small">This cut-out is what the replica is made from.</p>
              <div className="row row-end">
                <Button variant="ghost" onClick={() => setStep('frame')}>Frame again</Button>
                <Button onClick={() => setStep('replica')}>Yes, that’s it</Button>
              </div>
            </>
          )}
        </>
      )}

      {step === 'replica' && isolated && (
        <>
          <div className="compare">
            <figure>
              <div className="compare-result">
                <img src={isolated.url} alt="Your object" className="ai-result" />
              </div>
              <figcaption>Your {KIND_LABELS[kind].toLowerCase()}</figcaption>
            </figure>
            <figure>
              <div className="compare-result">
                {replica ? <img src={replica.url} alt="Miniature replica" className="ai-result reveal" /> : <span className="muted small">Not made yet</span>}
              </div>
              <figcaption>1:12 replica</figcaption>
            </figure>
          </div>
          {replica && fidelity && (
            <p className={`notice${fidelity.pass ? '' : ' notice-error'}`}>
              Likeness: colours {Math.round(fidelity.colour * 100)}%, shape {Math.round(fidelity.silhouette * 100)}%.{' '}
              {fidelity.pass ? 'Looks like yours.' : 'It may not match closely. Try again, or keep your photo.'}
            </p>
          )}
          {!replica && (
            <MiniatureMaker
              key={`${isolated.url}-${attempt}`}
              autoStart
              step={{ mode: 'replica', kind }}
              label="Make my replica"
              workingText="Crafting your miniature replica…"
              getInput={async () => isolated.img.blob}
              onResult={onReplica}
            />
          )}
          {replica && (
            <div className="stack">
              <Button onClick={() => { setUseCutout(false); setStep('details'); }}>Use this replica</Button>
              <div className="row">
                <Button variant="secondary" onClick={() => { setReplica(null); setFidelity(null); setAttempt((a) => a + 1); }}>Try another version</Button>
                <Button variant="ghost" onClick={() => { setUseCutout(true); setStep('details'); }}>Keep my photo instead</Button>
              </div>
            </div>
          )}
        </>
      )}

      {step === 'details' && framed && (
        <form className="stack" onSubmit={(e) => { e.preventDefault(); void save(); }}>
          <div className="details-thumb">
            {replica && !useCutout ? (
              <img src={replica.url} alt="" className="ai-result" />
            ) : (
              <img src={framed.url} alt="" className="framed-thumb" />
            )}
          </div>
          <label className="field">
            <span className="field-label">Name</span>
            <input className="input" value={name} maxLength={60} placeholder="e.g. Blue floral tea dress" onChange={(e) => setName(e.target.value)} />
          </label>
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
            <input className="input" value={place} maxLength={60} placeholder="e.g. a little shop in Hanoi" onChange={(e) => setPlace(e.target.value)} />
          </label>
          <label className="toggle-row">
            <input type="checkbox" checked={favorite} onChange={(e) => setFavorite(e.target.checked)} />
            <span><strong>Favourite</strong></span>
          </label>
          <p className="muted small">
            {replica && !useCutout && roomNoun(kind)
              ? `It goes straight into your ${roomNoun(kind)}. Drag it to move it.`
              : 'It is saved in your collection with its original photo.'}
          </p>
          <Button type="submit" block disabled={Boolean(busy)}>{busy ?? 'Save treasure'}</Button>
          <Button variant="ghost" block onClick={() => setStep(ai ? 'replica' : 'kind')}>Back</Button>
        </form>
      )}

      {step !== 'choose' && (
        <button type="button" className="link" onClick={startOver}>Start over</button>
      )}
    </main>
  );
}
