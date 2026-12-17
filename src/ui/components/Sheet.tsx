import { useEffect, useRef } from 'react';
import type { ReactNode } from 'react';
import { IconButton } from './Button';

/** A bottom sheet that slides up over the current screen. Escape or the backdrop closes it. */
export function Sheet(props: { title: string; onClose: () => void; children: ReactNode }) {
  const panel = useRef<HTMLDivElement>(null);
  const { onClose } = props;

  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null;
    panel.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
      previous?.focus?.();
    };
  }, [onClose]);

  return (
    <div className="sheet-root">
      <div className="sheet-backdrop" onClick={onClose} aria-hidden="true" />
      <div className="sheet" role="dialog" aria-modal="true" aria-label={props.title} tabIndex={-1} ref={panel}>
        <div className="sheet-grip" aria-hidden="true" />
        <div className="sheet-head">
          <h2 className="sheet-title">{props.title}</h2>
          <IconButton icon="close" label="Close" onClick={onClose} />
        </div>
        <div className="sheet-body">{props.children}</div>
      </div>
    </div>
  );
}

export function ConfirmInline(props: {
  message: string;
  confirmLabel: string;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  return (
    <div className="confirm" role="alertdialog" aria-label={props.message}>
      <p>{props.message}</p>
      <div className="row">
        <button type="button" className="btn btn-ghost" onClick={props.onCancel}>
          <span>Cancel</span>
        </button>
        <button type="button" className="btn btn-danger" onClick={props.onConfirm}>
          <span>{props.confirmLabel}</span>
        </button>
      </div>
    </div>
  );
}
