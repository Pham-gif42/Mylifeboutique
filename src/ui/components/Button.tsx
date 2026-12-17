import type { ReactNode } from 'react';
import { Icon } from './Icon';
import type { IconName } from './Icon';

type Variant = 'primary' | 'secondary' | 'ghost' | 'danger';

export function Button(props: {
  children: ReactNode;
  onClick?: () => void;
  variant?: Variant;
  icon?: IconName;
  type?: 'button' | 'submit';
  disabled?: boolean;
  block?: boolean;
  ariaLabel?: string;
}) {
  const { children, onClick, variant = 'primary', icon, type = 'button', disabled, block, ariaLabel } = props;
  return (
    <button
      type={type}
      className={`btn btn-${variant}${block ? ' btn-block' : ''}`}
      onClick={onClick}
      disabled={disabled}
      aria-label={ariaLabel}
    >
      {icon && <Icon name={icon} size={18} />}
      <span>{children}</span>
    </button>
  );
}

export function IconButton(props: { icon: IconName; label: string; onClick: () => void; pressed?: boolean }) {
  return (
    <button
      type="button"
      className="icon-btn"
      onClick={props.onClick}
      aria-label={props.label}
      aria-pressed={props.pressed}
      title={props.label}
    >
      <Icon name={props.icon} />
    </button>
  );
}

export function Chip(props: { label: string; selected?: boolean; onClick: () => void; tint?: string }) {
  return (
    <button
      type="button"
      className={`chip${props.selected ? ' chip-on' : ''}`}
      onClick={props.onClick}
      aria-pressed={props.selected}
      style={props.tint && !props.selected ? { background: props.tint } : undefined}
    >
      {props.label}
    </button>
  );
}
