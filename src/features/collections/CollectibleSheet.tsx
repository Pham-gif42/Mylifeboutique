import { useState } from 'react';
import { CATEGORIES, categoryLabel } from '../../domain/categories';
import type { CategoryId } from '../../domain/types';
import { formatDate, todayLocal } from '../../domain/ids';
import { useStore } from '../../state/AppStore';
import { Button, Chip, IconButton } from '../../ui/components/Button';
import { ConfirmInline, Sheet } from '../../ui/components/Sheet';
import { MiniatureImage, useImageUrl } from '../../ui/components/MiniatureImage';
import { Icon } from '../../ui/components/Icon';
import { MiniatureMaker } from '../ai/MiniatureMaker';
import { aiAvailable } from '../../services/ai';
import { KIND_LABELS, sceneById, sceneForKind } from '../../domain/scenes';
import type { ObjectKind } from '../../domain/types';

export function CollectibleSheet({ id }: { id: string }) {
  const { state, actions } = useStore();
  const item = state.collectibles.find((c) => c.id === id);
  const [editing, setEditing] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [draftName, setDraftName] = useState(item?.name ?? '');
  const [draftNotes, setDraftNotes] = useState(item?.notes ?? '');
  const [draftCategory, setDraftCategory] = useState<CategoryId>(item?.category ?? 'memories');
  const [draftDate, setDraftDate] = useState(item?.collectedOn ?? todayLocal());
  const [draftPlace, setDraftPlace] = useState(item?.location?.label ?? '');
  const [draftKind, setDraftKind] = useState<ObjectKind | undefined>(item?.objectKind);
  const photoUrl = useImageUrl(item?.originalImage);

  if (!item) return null;
  const placed = state.room?.placements.some((p) => p.collectibleId === id) ?? false;
  const inRoom = state.scenes.find((x) => x.placements.some((p) => p.collectibleId === id)) ?? null;
  const wardrobePlaced = Boolean(inRoom);
  const homeScene = sceneForKind(item.objectKind);

  return (
    <Sheet title={item.name} onClose={actions.closeSheet}>
      <div className="detail">
        <div className="detail-hero">
          <div className="detail-mini pop">
            <MiniatureImage item={item} />
          </div>
          <div className="detail-photo">
            {photoUrl ? (
              <img src={photoUrl} alt={`Original photo of ${item.name}`} />
            ) : (
              <span className="muted small">
                {item.artSource === 'sample' ? 'Sample items have no original photo.' : 'No original photo.'}
              </span>
            )}
          </div>
        </div>

        <div className="detail-meta">
          <span className="pill">{categoryLabel(item.category)}</span>
          <span className="pill">{formatDate(item.collectedOn)}</span>
          {item.location && (
            <span className="pill">
              <Icon name="pin" size={14} /> {item.location.label}
            </span>
          )}
          {item.objectKind && <span className="pill">{KIND_LABELS[item.objectKind]}</span>}
          {item.artSource === 'ai' && <span className="pill">1:12 replica · AI</span>}
          <span className="pill">Private</span>
          <IconButton
            icon={item.favorite ? 'heart-filled' : 'heart'}
            label={item.favorite ? 'Remove from favourites' : 'Add to favourites'}
            pressed={item.favorite}
            onClick={() => void actions.toggleFavorite(id)}
          />
        </div>

        {editing ? (
          <form
            className="stack"
            onSubmit={async (e) => {
              e.preventDefault();
              const place = draftPlace.trim();
              await actions.updateCollectible(id, {
                name: draftName.trim() || item.name,
                notes: draftNotes,
                category: draftCategory,
                collectedOn: draftDate || item.collectedOn,
                location: place ? { ...item.location, label: place } : undefined,
                objectKind: draftKind,
              });
              setEditing(false);
            }}
          >
            <label className="field">
              <span className="field-label">Name</span>
              <input className="input" value={draftName} maxLength={60} onChange={(e) => setDraftName(e.target.value)} />
            </label>
            <fieldset className="field">
              <legend className="field-label">Type</legend>
              <div className="chips">
                {(Object.keys(KIND_LABELS) as ObjectKind[]).map((k) => (
                  <Chip key={k} label={KIND_LABELS[k]} selected={draftKind === k} onClick={() => setDraftKind(k)} />
                ))}
              </div>
            </fieldset>
            <fieldset className="field">
              <legend className="field-label">Category</legend>
              <div className="chips">
                {CATEGORIES.map((c) => (
                  <Chip key={c.id} label={c.label} selected={draftCategory === c.id} onClick={() => setDraftCategory(c.id)} />
                ))}
              </div>
            </fieldset>
            <label className="field">
              <span className="field-label">Date</span>
              <input className="input" type="date" value={draftDate} max={todayLocal()} onChange={(e) => setDraftDate(e.target.value)} />
            </label>
            <label className="field">
              <span className="field-label">Place</span>
              <input className="input" value={draftPlace} maxLength={60} onChange={(e) => setDraftPlace(e.target.value)} />
            </label>
            <label className="field">
              <span className="field-label">Your memory</span>
              <textarea className="input" rows={3} value={draftNotes} maxLength={500} onChange={(e) => setDraftNotes(e.target.value)} />
            </label>
            <div className="row">
              <Button variant="ghost" onClick={() => setEditing(false)}>Cancel</Button>
              <Button type="submit">Save</Button>
            </div>
          </form>
        ) : (
          <p className="memory">{item.notes || <span className="muted">No memory written yet.</span>}</p>
        )}

        {state.collections.length > 0 && (
          <div className="field">
            <span className="field-label">In collections</span>
            <div className="chips">
              {state.collections.map((cl) => (
                <Chip
                  key={cl.id}
                  label={cl.name}
                  selected={cl.collectibleIds.includes(id)}
                  onClick={() => void actions.toggleInCollection(cl.id, id)}
                />
              ))}
            </div>
            {state.collections
              .filter((cl) => cl.collectibleIds.includes(id) && cl.coverCollectibleId !== id)
              .map((cl) => (
                <button key={cl.id} type="button" className="link" onClick={() => void actions.setCollectionCover(cl.id, id)}>
                  Use as cover of “{cl.name}”
                </button>
              ))}
          </div>
        )}

        {!editing && !confirmDelete && aiAvailable() && (item.artSource === 'photo-cutout' || item.artSource === 'ai') && (
          <div className="ai-detail">
            {item.objectKind ? (
              <MiniatureMaker
                key={`${item.id}-${item.updatedAt}`}
                step={{ mode: 'replica', kind: item.objectKind }}
                label={item.artSource === 'ai' ? 'Make another version' : 'Make miniature replica'}
                workingText="Crafting your miniature replica…"
                getInput={() => actions.replicaInputFor(id)}
                onResult={(img) => actions.applyMiniature(id, img)}
              />
            ) : (
              <p className="muted small">Choose what this is (Edit → Type) to make a miniature replica.</p>
            )}
            {item.artSource === 'ai' && item.framedImage && (
              <button type="button" className="link" onClick={() => void actions.showFramedPhoto(id)}>
                Use my photo instead
              </button>
            )}
          </div>
        )}

        {!editing && !confirmDelete && wardrobePlaced && (
          <button type="button" className="link" onClick={() => void actions.removeFromScene(id)}>
            Take out of the {sceneById(inRoom?.sceneId)?.noun ?? 'room'}
          </button>
        )}
        {!editing && !confirmDelete && !wardrobePlaced && item.artSource !== 'photo-cutout' && homeScene && (
          <button type="button" className="link" onClick={() => void actions.placeInScene(id)}>
            Put in the {homeScene.noun}
          </button>
        )}

        {!editing && !confirmDelete && (
          <div className="actions-grid">
            {placed ? (
              <Button variant="secondary" icon="shelf" onClick={() => void actions.removeFromBoutique(id)}>Take off shelf</Button>
            ) : (
              // Realistic pieces live in realistic rooms, never on the illustrated shelves.
              !item.objectKind && <Button icon="shelf" onClick={() => void actions.placeInBoutique(id)}>Place in boutique</Button>
            )}
            <Button
              variant="secondary"
              icon="brush"
              onClick={() => {
                setDraftName(item.name);
                setDraftNotes(item.notes);
                setDraftCategory(item.category);
                setDraftDate(item.collectedOn);
                setDraftPlace(item.location?.label ?? '');
                setDraftKind(item.objectKind);
                setEditing(true);
              }}
            >
              Edit
            </Button>
            <Button variant="ghost" icon="trash" onClick={() => setConfirmDelete(true)}>Delete</Button>
          </div>
        )}

        {confirmDelete && (
          <ConfirmInline
            message={`Delete “${item.name}”? This removes it from your boutique and collections and can’t be undone.`}
            confirmLabel="Delete"
            onCancel={() => setConfirmDelete(false)}
            onConfirm={() => void actions.deleteCollectible(id)}
          />
        )}
      </div>
    </Sheet>
  );
}
