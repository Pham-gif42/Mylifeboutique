import { useStore } from '../../state/AppStore';
import { Button } from '../../ui/components/Button';
import { SampleArt } from '../../assets/sampleArt';

const FLOW = [
  { title: 'Take or choose a photo', text: 'Camera or photo library. Nothing is uploaded.' },
  { title: 'Frame your object', text: 'Crop to the one thing you love.' },
  { title: 'Make it a miniature', text: 'Clay style first. You see the result before saving.' },
  { title: 'Add the memory', text: 'Name, date, a few words, a place if you want.' },
];

/**
 * Stage 1 placeholder. Capture is built in Stage 4 (photo, crop, details) and
 * Stage 5 (real AI). This screen says so plainly and has no fake buttons.
 */
export function CaptureScreen() {
  const { actions } = useStore();
  return (
    <main className="screen">
      <header className="screen-head">
        <h1 className="display">Capture</h1>
        <p className="muted">Turn something you love into a tiny treasure.</p>
      </header>

      <div className="capture-hero">
        <div className="capture-photo" aria-hidden="true">
          <span>your photo</span>
        </div>
        <span className="capture-arrow" aria-hidden="true">→</span>
        <div className="capture-mini">
          <SampleArt assetId="matcha" title="Example miniature (sample art)" />
          <span className="badge-sample">Sample</span>
        </div>
      </div>

      <ol className="steps">
        {FLOW.map((s, i) => (
          <li key={s.title} className="step">
            <span className="step-n" aria-hidden="true">{i + 1}</span>
            <span>
              <strong>{s.title}</strong>
              <span className="muted">{s.text}</span>
            </span>
          </li>
        ))}
      </ol>

      <p className="notice">
        <strong>Coming next.</strong> Photo capture is built in Stage 4 and real AI miniatures in Stage 5. Until then the
        app runs on clearly labelled sample items.
      </p>
      <Button variant="secondary" block onClick={() => actions.go('collections')}>Browse my collection</Button>
    </main>
  );
}
