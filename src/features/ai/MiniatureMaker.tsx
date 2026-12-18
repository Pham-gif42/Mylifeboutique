// Runs one AI step (isolate or replica) with permission first, progress, cancel and clear errors.

import { useEffect, useRef, useState } from 'react';
import { useStore } from '../../state/AppStore';
import { AiError, runAiStep } from '../../services/ai';
import type { AiStep } from '../../services/ai';
import { trimTransparent } from '../../services/fidelity';
import type { EncodedImage } from '../../data/imageProcessing';
import { Button } from '../../ui/components/Button';

type Phase = 'idle' | 'consent' | 'working' | 'error';

export function MiniatureMaker(props: {
  getInput: () => Promise<Blob | null>;
  step: AiStep;
  onResult: (img: EncodedImage) => void | Promise<void>;
  label: string;
  workingText?: string;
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
      const input = await props.getInput();
      if (!input) throw new AiError('no_photo', 'This item has no photo to work from.');
      const device = await actions.aiDeviceId();
      const res = await runAiStep(input, device, props.step, ctrl.signal);
      const trimmed = await trimTransparent(res.blob);
      setPhase('idle');
      // Announce credits first, so any message from onResult (such as an automatic retry) stays visible.
      if (props.step.mode === 'replica' && res.creditsUsed != null && res.creditsLimit != null) {
        const left = Math.max(0, res.creditsLimit - res.creditsUsed);
        actions.toast(`Replica ready. ${left} free ${left === 1 ? 'credit' : 'credits'} left this month.`);
      }
      await props.onResult(trimmed);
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
        <strong>Send this photo to make your replica?</strong>
        <p className="muted small">
          Only the square you framed is sent, without location or other hidden data. It goes through the My Life Boutique
          server to OpenAI, which isolates the object and makes the miniature replica. Under OpenAI’s API terms it isn’t
          used to train their models by default. You can turn this off any time in Me.
        </p>
        <div className="row">
          <Button
            onClick={async () => {
              await actions.setAiConsent(true);
              void run();
            }}
          >
            Allow and continue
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
        <strong>{props.workingText ?? 'Working…'}</strong>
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
        {phase === 'error' ? 'Try again' : props.label}
      </Button>
    </div>
  );
}
