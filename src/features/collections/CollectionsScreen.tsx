import { useMemo, useState } from 'react';
import { CATEGORIES, categoryLabel } from '../../domain/categories';
import { formatDate } from '../../domain/ids';
import { useStore } from '../../state/AppStore';
import type { LibrarySort } from '../../state/AppStore';
import type { Collectible } from '../../domain/types';
import { Button, Chip } from '../../ui/components/Button';
import { ConfirmInline } from '../../ui/components/Sheet';
import { MiniatureImage } from '../../ui/components/MiniatureImage';
import { Icon } from '../../ui/components/Icon';

export function CollectionsScreen() {
  const { state, actions } = useStore();
  const { collectibles, collections, filter } = state;
  const [creating, setCreating] = useState(false);
  const [newName, setNewName] = useState('');
  const [renaming, setRenaming] = useState<string | null>(null);
  const [renameText, setRenameText] = useState('');
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null);

  const activeCollection = collections.find((c) => c.id === filter.collectionId) ?? null;

  const shown = useMemo(() => {
    const q = filter.query.trim().toLowerCase();
    const list = collectibles.filter((c) => {
      if (filter.category !== 'all' && c.category !== filter.category) return false;
      if (filter.favoritesOnly && !c.favorite) return false;
      if (activeCollection && !activeCollection.collectibleIds.includes(c.id)) return false;
      if (q && !`${c.name} ${c.notes} ${categoryLabel(c.category)} ${c.location?.label ?? ''}`.toLowerCase().includes(q)) return false;
      return true;
    });
    const byName = (a: Collectible, b: Collectible) => a.name.localeCompare(b.name);
    if (filter.sort === 'oldest') list.sort((a, b) => a.collectedOn.localeCompare(b.collectedOn) || byName(a, b));
    else if (filter.sort === 'name') list.sort(byName);
    else if (filter.sort === 'category') list.sort((a, b) => categoryLabel(a.category).localeCompare(categoryLabel(b.category)) || byName(a, b));
    return list; // 'newest' is the store's own order
  }, [collectibles, filter, activeCollection]);

  const counts = useMemo(() => {
    const m = new Map<string, number>();
    for (const c of collectibles) m.set(c.category, (m.get(c.category) ?? 0) + 1);
    return m;
  }, [collectibles]);

  const filtersOn = filter.category !== 'all' || filter.favoritesOnly || filter.query || filter.collectionId;

  return (
    <main className="screen">
      <header className="screen-head">
        <h1 className="display">Collections</h1>
        <p className="muted">{collectibles.length} {collectibles.length === 1 ? 'treasure' : 'treasures'}, all private to you</p>
      </header>

      <label className="search">
        <Icon name="search" size={18} />
        <input
          className="search-input"
          type="search"
          placeholder="Search names, memories, places"
          value={filter.query}
          onChange={(e) => actions.setFilter({ query: e.target.value })}
          aria-label="Search your collection"
        />
      </label>

      <section className="section">
        <div className="section-head">
          <h2 className="h2">My collections</h2>
          {!creating && (
            <button type="button" className="link" onClick={() => setCreating(true)}>
              New collection
            </button>
          )}
        </div>
        {creating && (
          <form
            className="row inline-form"
            onSubmit={async (e) => {
              e.preventDefault();
              await actions.createCollection(newName);
              setNewName('');
              setCreating(false);
            }}
          >
            <input className="input" autoFocus value={newName} maxLength={40} placeholder="e.g. Café diaries" onChange={(e) => setNewName(e.target.value)} aria-label="New collection name" />
            <Button type="submit" disabled={!newName.trim()}>Create</Button>
            <Button variant="ghost" onClick={() => setCreating(false)}>Cancel</Button>
          </form>
        )}
        {collections.length === 0 && !creating ? (
          <p className="muted small">Group treasures your own way, like “Birthday gifts” or “Paris 2026”.</p>
        ) : (
          <div className="albums">
            {collections.map((cl) => {
              const cover = collectibles.find((c) => c.id === cl.coverCollectibleId) ?? collectibles.find((c) => cl.collectibleIds.includes(c.id));
              const on = filter.collectionId === cl.id;
              return (
                <div key={cl.id} className={`album${on ? ' album-on' : ''}`}>
                  <button
                    type="button"
                    className="album-main"
                    aria-pressed={on}
                    onClick={() => actions.setFilter({ collectionId: on ? null : cl.id })}
                  >
                    <span className="album-cover">{cover ? <MiniatureImage item={cover} badge={false} /> : null}</span>
                    <span className="album-name">{cl.name}</span>
                    <span className="muted small">{cl.collectibleIds.length} items</span>
                  </button>
                  {on && renaming !== cl.id && confirmDelete !== cl.id && (
                    <div className="row album-tools">
                      <button type="button" className="link" onClick={() => { setRenaming(cl.id); setRenameText(cl.name); }}>Rename</button>
                      <button type="button" className="link danger" onClick={() => setConfirmDelete(cl.id)}>Delete</button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
        {renaming && (
          <form
            className="row inline-form"
            onSubmit={async (e) => {
              e.preventDefault();
              await actions.renameCollection(renaming, renameText);
              setRenaming(null);
            }}
          >
            <input className="input" autoFocus value={renameText} maxLength={40} onChange={(e) => setRenameText(e.target.value)} aria-label="Collection name" />
            <Button type="submit">Save</Button>
            <Button variant="ghost" onClick={() => setRenaming(null)}>Cancel</Button>
          </form>
        )}
        {confirmDelete && (
          <ConfirmInline
            message="Delete this collection? The items inside stay in your library."
            confirmLabel="Delete collection"
            onCancel={() => setConfirmDelete(null)}
            onConfirm={async () => {
              await actions.deleteCollection(confirmDelete);
              setConfirmDelete(null);
            }}
          />
        )}
      </section>

      <div className="chips chips-scroll" role="group" aria-label="Filter by category">
        <Chip label="All" selected={filter.category === 'all'} onClick={() => actions.setFilter({ category: 'all' })} />
        <Chip label="Favourites" selected={filter.favoritesOnly} onClick={() => actions.setFilter({ favoritesOnly: !filter.favoritesOnly })} />
        {CATEGORIES.filter((c) => counts.has(c.id)).map((c) => (
          <Chip
            key={c.id}
            label={`${c.label} · ${counts.get(c.id)}`}
            selected={filter.category === c.id}
            onClick={() => actions.setFilter({ category: filter.category === c.id ? 'all' : c.id })}
          />
        ))}
      </div>

      <div className="sort-row">
        <span className="muted small">
          {shown.length} shown
        </span>
        <label className="sort">
          <span className="sr-only">Sort by</span>
          <select value={filter.sort} onChange={(e) => actions.setFilter({ sort: e.target.value as LibrarySort })} aria-label="Sort by">
            <option value="newest">Newest first</option>
            <option value="oldest">Oldest first</option>
            <option value="name">Name A–Z</option>
            <option value="category">Category</option>
          </select>
        </label>
      </div>

      {shown.length === 0 ? (
        <div className="empty">
          <p className="display-sm">{collectibles.length === 0 ? 'Your collection is empty' : 'Nothing matches'}</p>
          <p className="muted small">
            {collectibles.length === 0
              ? 'Tap Capture to add your first treasure from a photo.'
              : 'Try another filter.'}
          </p>
          {filtersOn && (
            <Button variant="secondary" onClick={() => actions.setFilter({ category: 'all', favoritesOnly: false, query: '', collectionId: null })}>
              Clear filters
            </Button>
          )}
        </div>
      ) : (
        <ul className="grid" aria-label="Your treasures">
          {shown.map((c) => (
            <li key={c.id}>
              <button type="button" className="card" onClick={() => actions.openSheet({ type: 'collectible', id: c.id })}>
                <span className="card-art" style={{ background: CATEGORIES.find((x) => x.id === c.category)?.tint }}>
                  <MiniatureImage item={c} />
                  {c.favorite && (
                    <span className="card-fav" aria-label="Favourite">
                      <Icon name="heart-filled" size={16} />
                    </span>
                  )}
                </span>
                <span className="card-name">{c.name}</span>
                <span className="card-date">{formatDate(c.collectedOn)}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}
