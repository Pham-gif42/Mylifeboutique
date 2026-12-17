import { useState } from 'react';
import type { CategoryId, ThemeId } from '../../domain/types';
import { CATEGORIES } from '../../domain/categories';
import { THEMES } from '../../domain/themes';
import { createRoom } from '../../data/sampleData';
import { useStore } from '../../state/AppStore';
import { Button, Chip } from '../../ui/components/Button';
import { BoutiqueStage } from '../boutique/BoutiqueStage';

const STEPS = [
  { n: '1', title: 'Capture something you love', text: 'A drink, a perfume, a gift, a souvenir.' },
  { n: '2', title: 'Turn it into a tiny treasure', text: 'It becomes a handmade-looking miniature.' },
  { n: '3', title: 'Build your own little world', text: 'Arrange it in your boutique and share it.' },
];

export function Onboarding() {
  const { actions } = useStore();
  const [step, setStep] = useState<'welcome' | 'setup'>('welcome');
  const [name, setName] = useState('');
  const [themeId, setThemeId] = useState<ThemeId>('rose');
  const [interests, setInterests] = useState<CategoryId[]>([]);
  const [withSamples, setWithSamples] = useState(true);
  const [busy, setBusy] = useState(false);

  const previewRoom = createRoom('preview', themeId);
  const toggle = (id: CategoryId) =>
    setInterests((list) => (list.includes(id) ? list.filter((x) => x !== id) : [...list, id]));

  if (step === 'welcome') {
    return (
      <main className="onboard">
        <div className="onboard-stage reveal">
          <BoutiqueStage room={previewRoom} boutiqueName="My Life Boutique" collectibles={[]} />
        </div>
        <p className="eyebrow">Your personality, in a little world</p>
        <h1 className="display">My Life Boutique</h1>
        <ol className="steps">
          {STEPS.map((s) => (
            <li key={s.n} className="step">
              <span className="step-n" aria-hidden="true">{s.n}</span>
              <span>
                <strong>{s.title}</strong>
                <span className="muted">{s.text}</span>
              </span>
            </li>
          ))}
        </ol>
        <Button
          block
          onClick={() => {
            setStep('setup');
            window.scrollTo({ top: 0 });
          }}
        >
          Start my boutique
        </Button>
        <p className="fineprint">No account needed. Everything stays on this device.</p>
      </main>
    );
  }

  return (
    <main className="onboard">
      <form
        className="stack"
        onSubmit={async (e) => {
          e.preventDefault();
          setBusy(true);
          await actions.completeOnboarding({ boutiqueName: name, themeId, interests, withSamples });
          setBusy(false);
          window.scrollTo({ top: 0 });
        }}
      >
        <div className="onboard-stage small">
          <BoutiqueStage room={previewRoom} boutiqueName={name.trim() || 'My Little Boutique'} collectibles={[]} />
        </div>

        <label className="field">
          <span className="field-label">Name your boutique</span>
          <input
            className="input"
            value={name}
            maxLength={28}
            placeholder="My Little Boutique"
            onChange={(e) => setName(e.target.value)}
            autoComplete="off"
          />
        </label>

        <fieldset className="field">
          <legend className="field-label">Choose a look</legend>
          <div className="swatches">
            {THEMES.map((t) => (
              <button
                key={t.id}
                type="button"
                className={`swatch${themeId === t.id ? ' swatch-on' : ''}`}
                onClick={() => setThemeId(t.id)}
                aria-pressed={themeId === t.id}
              >
                <span className="swatch-dot" style={{ background: t.furniture.awning }} />
                <span>{t.label}</span>
              </button>
            ))}
          </div>
        </fieldset>

        <fieldset className="field">
          <legend className="field-label">What do you love collecting?</legend>
          <div className="chips">
            {CATEGORIES.map((c) => (
              <Chip key={c.id} label={c.label} selected={interests.includes(c.id)} onClick={() => toggle(c.id)} />
            ))}
          </div>
        </fieldset>

        <label className="toggle-row">
          <input type="checkbox" checked={withSamples} onChange={(e) => setWithSamples(e.target.checked)} />
          <span>
            <strong>Start with sample items</strong>
            <span className="muted">Ten example miniatures, clearly labelled “Sample”. Remove them any time.</span>
          </span>
        </label>

        <Button type="submit" block disabled={busy}>
          {busy ? 'Opening…' : 'Open my boutique'}
        </Button>
        <Button variant="ghost" block onClick={() => setStep('welcome')}>Back</Button>
      </form>
    </main>
  );
}
