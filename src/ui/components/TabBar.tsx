import type { Tab } from '../../state/AppStore';
import { Icon } from './Icon';
import type { IconName } from './Icon';

const TABS: { id: Tab; label: string; icon: IconName }[] = [
  { id: 'home', label: 'Home', icon: 'home' },
  { id: 'collections', label: 'Collections', icon: 'collections' },
  { id: 'capture', label: 'Capture', icon: 'capture' },
  { id: 'profile', label: 'Me', icon: 'profile' },
];

export function TabBar({ current, onChange }: { current: Tab; onChange: (t: Tab) => void }) {
  return (
    <nav className="tabbar" aria-label="Main">
      {TABS.map((t) => (
        <button
          key={t.id}
          type="button"
          className={`tab${t.id === 'capture' ? ' tab-capture' : ''}${current === t.id ? ' tab-on' : ''}`}
          aria-current={current === t.id ? 'page' : undefined}
          onClick={() => onChange(t.id)}
        >
          <span className="tab-icon">
            <Icon name={t.icon} size={t.id === 'capture' ? 26 : 22} />
          </span>
          <span className="tab-label">{t.label}</span>
        </button>
      ))}
    </nav>
  );
}
