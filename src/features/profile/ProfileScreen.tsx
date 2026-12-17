import { useEffect, useState } from 'react';
import { useStore } from '../../state/AppStore';
import { Button } from '../../ui/components/Button';
import { ConfirmInline } from '../../ui/components/Sheet';
import { aiAvailable } from '../../services/ai';

const APP_VERSION = '0.9.0';

export function ProfileScreen() {
  const { state, actions } = useStore();
  const [confirm, setConfirm] = useState<'samples' | 'everything' | null>(null);
  const [persisted, setPersisted] = useState<boolean | null>(null);
  const { profile, collectibles, collections, room } = state;

  useEffect(() => {
    navigator.storage?.persisted?.().then(setPersisted).catch(() => setPersisted(null));
  }, []);

  if (!profile) return null;
  const sampleCount = collectibles.filter((c) => c.artSource === 'sample').length;

  const download = async () => {
    const blob = await actions.exportData();
    if (!blob) return;
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `my-life-boutique-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    actions.toast('Your data file is downloading.');
  };

  return (
    <main className="screen">
      <header className="screen-head">
        <h1 className="display">Me</h1>
        <p className="muted">{profile.boutiqueName}</p>
      </header>

      <section className="panel">
        <h2 className="h2">Your boutique</h2>
        <p className="muted small">
          {collectibles.length} treasures · {collections.length} collections · {room?.placements.length ?? 0} on the shelves
        </p>
        <Button variant="secondary" icon="brush" onClick={() => actions.openSheet({ type: 'customize' })}>
          Name and look
        </Button>
      </section>

      {aiAvailable() && (
        <section className="panel">
          <h2 className="h2">AI miniatures</h2>
          <label className="toggle-row">
            <input
              type="checkbox"
              checked={profile.privacy.aiProcessingConsent}
              onChange={(e) => void actions.setAiConsent(e.target.checked)}
            />
            <span>
              <strong>Allow sending framed photos for clay miniatures</strong>
              <span className="muted">When off, you’ll be asked each time before anything is sent.</span>
            </span>
          </label>
        </section>
      )}

      <section className="panel">
        <h2 className="h2">My Life Wrapped</h2>
        {collectibles.length > 0 ? (
          <>
            <p className="muted small">A little recap of each month, made only from the treasures you collected.</p>
            <Button variant="secondary" icon="collections" onClick={() => actions.openSheet({ type: 'wrapped' })}>
              Open my recap
            </Button>
          </>
        ) : (
          <p className="muted small">Capture a few treasures and your first monthly recap appears here.</p>
        )}
      </section>

      <section className="panel">
        <h2 className="h2">Social Studio</h2>
        <p className="muted small">Make a story or post from your favourites, your boutique or the little things that made you happy.</p>
        <Button variant="secondary" icon="share" onClick={() => actions.openSheet({ type: 'studio' })}>
          Open Social Studio
        </Button>
      </section>

      <section className="panel">
        <h2 className="h2">Privacy</h2>
        <ul className="facts">
          <li>Everything is private and saved only on this device.</li>
          <li>No account, no tracking, nothing published.</li>
          <li>
            {aiAvailable()
              ? 'AI miniatures: only the square you frame is sent, and only when you tap “Make clay miniature”.'
              : 'AI miniatures are not connected, so no photo ever leaves this phone.'}
          </li>
          <li>
            Storage protection:{' '}
            {persisted === null ? 'not reported by this browser' : persisted ? 'on' : 'not yet granted'}. On iPhone, adding
            the app to your Home Screen helps keep your data.
          </li>
        </ul>
      </section>

      {sampleCount > 0 && (
        <section className="panel">
          <h2 className="h2">Sample items</h2>
          <p className="muted small">
            {sampleCount} sample miniatures are shown so you can try the app. They are illustrations, not AI results.
          </p>
          {confirm === 'samples' ? (
            <ConfirmInline
              message={`Remove all ${sampleCount} sample items? Your own items stay.`}
              confirmLabel="Remove samples"
              onCancel={() => setConfirm(null)}
              onConfirm={async () => {
                await actions.removeSamples();
                setConfirm(null);
              }}
            />
          ) : (
            <Button variant="secondary" onClick={() => setConfirm('samples')}>Remove sample items</Button>
          )}
        </section>
      )}

      <section className="panel">
        <h2 className="h2">Your data</h2>
        <p className="muted small">Download a copy of your boutique, collections and memories as a file.</p>
        <Button variant="secondary" icon="download" onClick={() => void download()}>Export my data</Button>
      </section>

      <section className="panel panel-danger">
        <h2 className="h2">Delete everything</h2>
        <p className="muted small">Removes your boutique, every collectible, photo and memory from this device.</p>
        {confirm === 'everything' ? (
          <ConfirmInline
            message="Delete everything on this device? This can’t be undone."
            confirmLabel="Delete everything"
            onCancel={() => setConfirm(null)}
            onConfirm={() => void actions.deleteEverything()}
          />
        ) : (
          <Button variant="danger" icon="trash" onClick={() => setConfirm('everything')}>Delete everything</Button>
        )}
      </section>

      <p className="fineprint">My Life Boutique {APP_VERSION}</p>
    </main>
  );
}
