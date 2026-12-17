import { useState } from 'react';
import { categoryLabel } from '../../domain/categories';
import { formatDate } from '../../domain/ids';
import { useStore } from '../../state/AppStore';
import { Button, Chip, IconButton } from '../../ui/components/Button';
import { ConfirmInline, Sheet } from '../../ui/components/Sheet';
import { MiniatureImage, useImageUrl } from '../../ui/components/MiniatureImage';
import { Icon } from '../../ui/components/Icon';

export function CollectibleSheet({ id }: { id: string }) {
  const { state, actions } = useStore();
  const item = state.collectibles.find((c) => c.id === id);
  const [editing, setEditing] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [draftName, setDraftName] = useState(item?.name ?? '');
  const [draftNotes, setDraftNotes] = useState(item?.notes ?? '');
  const photoUrl = useImageUrl(item?.originalImage);

  if (!item) return null;
  const placed = state.room?.placements.some((p) => p.collectibleId === id) ?? false;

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
              await actions.updateCollectible(id, { name: draftName.trim() || item.name, notes: draftNotes });
              setEditing(false);
            }}
          >
            <label className="field">
              <span className="field-label">Name</span>
              <input className="input" value={draftName} maxLength={60} onChange={(e) => setDraftName(e.target.value)} />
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
          </div>
        )}

        {!editing && !confirmDelete && (
          <div className="actions-grid">
            {placed ? (
              <Button variant="secondary" icon="shelf" onClick={() => void actions.removeFromBoutique(id)}>Take off shelf</Button>
            ) : (
              <Button icon="shelf" onClick={() => void actions.placeInBoutique(id)}>Place in boutique</Button>
            )}
            <Button
              variant="secondary"
              icon="brush"
              onClick={() => {
                setDraftName(item.name);
                setDraftNotes(item.notes);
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
