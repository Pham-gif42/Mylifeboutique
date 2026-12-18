import { useState } from 'react';
import { CATEGORIES } from '../../domain/categories';
import { THEMES } from '../../domain/themes';
import { monthLabel, monthsWithItems } from '../../domain/wrapped';
import { useStore } from '../../state/AppStore';
import { Button, Chip, IconButton } from '../../ui/components/Button';
import { Sheet } from '../../ui/components/Sheet';
import { MiniatureImage } from '../../ui/components/MiniatureImage';
import { BoutiqueStage } from '../boutique/BoutiqueStage';
import { MiniatureScene } from '../scene/MiniatureScene';
import { sceneById } from '../../domain/scenes';

export function HomeScreen() {
  const { state, actions } = useStore();
  const { profile, room, scenes, collectibles } = state;
  if (!profile || !room) return null;
  // The illustrated shop is only offered when it holds something.
  const hasBoutique = room.placements.length > 0;
  const sceneRoom = state.activeRoom === 'boutique' && hasBoutique ? null : scenes.find((x) => x.sceneId === state.activeRoom) ?? scenes[0] ?? null;
  const scene = sceneById(sceneRoom?.sceneId);
  const showScene = Boolean(sceneRoom && scene);

  const recent = collectibles.slice(0, 8);
  const usedCategories = CATEGORIES.filter((c) => collectibles.some((i) => i.category === c.id));
  const hasSamples = collectibles.some((c) => c.artSource === 'sample');
  const latest = monthsWithItems(collectibles)[0];
  const latestMonth = latest ? monthLabel(latest).month : '';

  return (
    <main className="screen home">
      <header className="home-head">
        <div>
          <p className="eyebrow">My Life Boutique</p>
          <h1 className="display">{profile.boutiqueName}</h1>
        </div>
        <div className="home-actions">
          {!showScene && (
            <Button variant="secondary" icon="shelf" onClick={() => actions.openSheet({ type: 'editor' })}>
              Arrange
            </Button>
          )}
          <IconButton icon="share" label="Share" onClick={() => actions.openSheet({ type: 'studio' })} />
        </div>
      </header>

      {(scenes.length > 1 || hasBoutique) && (
        <div className="room-switch" role="group" aria-label="Rooms">
          {scenes.map((x) => (
            <Chip
              key={x.id}
              label={sceneById(x.sceneId)?.name ?? x.name}
              selected={sceneRoom?.id === x.id}
              onClick={() => actions.setActiveRoom(x.sceneId ?? 'wardrobe')}
            />
          ))}
          {hasBoutique && <Chip label="Little boutique" selected={!showScene} onClick={() => actions.setActiveRoom('boutique')} />}
        </div>
      )}

      {showScene && sceneRoom && scene ? (
        <section className="scene-wrap reveal" aria-label={`Your ${scene.noun}`} key={scene.id}>
          <MiniatureScene
            scene={scene}
            room={sceneRoom}
            collectibles={collectibles}
            onSelect={(id) => actions.openSheet({ type: 'collectible', id })}
            onMove={(id, anchorId, offset) => void actions.moveInScene(id, anchorId, offset)}
            onReject={actions.toast}
          />
          <p className="scene-hint">{scene.hint}</p>
          {sceneRoom.placements.length === 0 && (
            <div className="stage-empty">
              <p className="display-sm">{scene.empty.title}</p>
              <p className="muted small">{scene.empty.text}</p>
              <Button icon="capture" onClick={() => actions.go('capture')}>Capture</Button>
            </div>
          )}
        </section>
      ) : (
      <section className="stage-wrap reveal" aria-label="Your boutique">
        <BoutiqueStage
          room={room}
          boutiqueName={profile.boutiqueName}
          collectibles={collectibles}
          onSelect={(id) => actions.openSheet({ type: 'collectible', id })}
        />
        {room.placements.length === 0 && (
          <div className="stage-empty">
            <p className="display-sm">Your shelves are waiting</p>
            <p className="muted small">
              {collectibles.length > 0 ? 'Put your treasures on display.' : 'Photograph something you love to begin.'}
            </p>
            {collectibles.length > 0 ? (
              <Button onClick={() => actions.openSheet({ type: 'editor' })}>Arrange shelves</Button>
            ) : (
              <Button icon="capture" onClick={() => actions.go('capture')}>Capture</Button>
            )}
          </div>
        )}
      </section>
      )}

      {hasSamples && (
        <p className="notice">
          Pieces marked <strong>Sample</strong> are demo renders, not replicas of your things.{' '}
          <button type="button" className="link" onClick={() => actions.go('profile')}>Manage samples</button>
        </p>
      )}

      {recent.length > 0 && (
        <button type="button" className="wrapped-teaser" onClick={() => actions.openSheet({ type: 'wrapped' })}>
          <span className="eyebrow">My Life Wrapped</span>
          <span className="display-sm">Your {latestMonth}, wrapped</span>
          <span className="muted small">A little recap of what you collected →</span>
        </button>
      )}

      {recent.length > 0 && (
        <section className="section">
          <div className="section-head">
            <h2 className="h2">Recently collected</h2>
            <button type="button" className="link" onClick={() => actions.go('collections')}>See all</button>
          </div>
          <div className="strip" role="list">
            {recent.map((c) => (
              <button
                key={c.id}
                type="button"
                role="listitem"
                className="strip-item"
                onClick={() => actions.openSheet({ type: 'collectible', id: c.id })}
              >
                <MiniatureImage item={c} badge={false} />
                <span className="strip-name">{c.name}</span>
              </button>
            ))}
          </div>
        </section>
      )}

      {usedCategories.length > 0 && (
        <section className="section">
          <h2 className="h2">Browse by category</h2>
          <div className="chips">
            {usedCategories.map((c) => (
              <Chip
                key={c.id}
                label={c.label}
                tint={c.tint}
                onClick={() => {
                  actions.setFilter({ category: c.id, favoritesOnly: false, query: '', collectionId: null });
                  actions.go('collections');
                }}
              />
            ))}
          </div>
        </section>
      )}
    </main>
  );
}

export function CustomizeSheet() {
  const { state, actions } = useStore();
  const [name, setName] = useState(state.profile?.boutiqueName ?? '');
  if (!state.profile || !state.room) return null;
  const current = state.room.themeId;

  return (
    <Sheet title="Name and look" onClose={actions.closeSheet}>
      <form
        className="stack"
        onSubmit={async (e) => {
          e.preventDefault();
          const trimmed = name.trim();
          if (trimmed) await actions.updateProfile({ boutiqueName: trimmed });
          actions.closeSheet();
        }}
      >
        <label className="field">
          <span className="field-label">Boutique name</span>
          <input className="input" value={name} maxLength={28} onChange={(e) => setName(e.target.value)} />
        </label>
        <fieldset className="field">
          <legend className="field-label">Look</legend>
          <div className="swatches">
            {THEMES.map((t) => (
              <button
                key={t.id}
                type="button"
                className={`swatch${current === t.id ? ' swatch-on' : ''}`}
                aria-pressed={current === t.id}
                onClick={() => void actions.setTheme(t.id)}
              >
                <span className="swatch-dot" style={{ background: t.furniture.awning }} />
                <span>{t.label}</span>
              </button>
            ))}
          </div>
        </fieldset>
        <p className="muted small">To move items, change colours or shelves, use Arrange on the Home screen.</p>
        <Button type="submit" block>Done</Button>
      </form>
    </Sheet>
  );
}
