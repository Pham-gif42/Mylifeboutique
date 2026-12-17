// Asks for consent once, sends the framed photo to our server function, and returns the clay miniature.

import { useEffect, useRef, useState } from 'react';
import { useStore } from '../../state/AppStore';
import { AiError, makeMiniature } from '../../services/ai';
import type { EncodedImage } from '../../data/imageProcessing';
import { Button } from '../../ui/components/Button';

type Phase = 'idle' | 'consent' | 'working' | 'error';

export function MiniatureMaker(props: {
  getFramed: () => Promise<Blob | null>;
  onResult: (img: EncodedImage) => void | Promise<void>;
  label?: string;
  autoStart?: boolean;
}) {
  const { state, actions } = useStore();
  const consent = state.profile?.privacy.aiProcessingConsent ?? false;
  const [phase, setPhase] = useState<Phase>('idle');
  const [error, setError] = useState<string | null>(null);
  const abort = useRef<AbortController | null>(null);

  useEffect(() => () => abort.current?.abort(), []);

  const run = async () => {
    setError(null);
    setPhase('working');
    const ctrl = new AbortController();
    abort.current = ctrl;
    try {
      const framed = await props.getFramed();
      if (!framed) throw new AiError('no_photo', 'This item has no photo to make a miniature from.');
      const device = await actions.aiDeviceId();
      const res = await makeMiniature(framed, device, 'clay', ctrl.signal);
      await props.onResult({ blob: res.blob, width: res.width, height: res.height });
      setPhase('idle');
      if (res.creditsUsed != null && res.creditsLimit != null) {
        const left = Math.max(0, res.creditsLimit - res.creditsUsed);
        actions.toast(`Miniature ready. ${left} free ${left === 1 ? 'miniature' : 'miniatures'} left this month.`);
      } else {
        actions.toast('Your clay miniature is ready.');
      }
    } catch (err) {
      if (err instanceof AiError && err.code === 'cancelled') {
        setPhase('idle');
        return;
      }
      setError(err instanceof Error ? err.message : 'Something went wrong. Please try again.');
      setPhase('error');
    } finally {
      abort.current = null;
    }
  };

  const start = () => (consent ? void run() : setPhase('consent'));

  useEffect(() => {
    if (props.autoStart) start();
    // only on mount
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (phase === 'consent') {
    return (
      <div className="ai-box" role="group" aria-label="Allow AI processing">
        <strong>Send this photo to make your miniature?</strong>
        <p className="muted small">
          Only the square you framed is sent, without location or other hidden data. It goes through the My Life Boutique
          server to OpenAI, which turns it into a clay miniature. Under OpenAI’s API terms it isn’t used to train their
          models by default. You can turn this off any time in Me.
        </p>
        <div className="row">
          <Button
            onClick={async () => {
              await actions.setAiConsent(true);
              void run();
            }}
          >
            Allow and make it
          </Button>
          <Button variant="ghost" onClick={() => setPhase('idle')}>
            Not now
          </Button>
        </div>
      </div>
    );
  }

  if (phase === 'working') {
    return (
      <div className="ai-box ai-working" role="status" aria-live="polite">
        <span className="ai-shimmer" aria-hidden="true" />
        <strong>Shaping your miniature…</strong>
        <span className="muted small">This usually takes under a minute.</span>
        <Button variant="ghost" onClick={() => abort.current?.abort()}>
          Cancel
        </Button>
      </div>
    );
  }

  return (
    <div className="ai-actions">
      {phase === 'error' && error && (
        <p className="notice notice-error" role="alert">
          {error}
        </p>
      )}
      <Button icon="brush" onClick={start}>
        {phase === 'error' ? 'Try again' : (props.label ?? 'Make clay miniature')}
      </Button>
    </div>
  );
}
