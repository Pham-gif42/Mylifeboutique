import { useEffect } from 'react';
import { ArtDefs } from './assets/sampleArt';
import { useStore } from './state/AppStore';
import { TabBar } from './ui/components/TabBar';
import { Onboarding } from './features/onboarding/Onboarding';
import { CustomizeSheet, HomeScreen } from './features/home/HomeScreen';
import { CollectionsScreen } from './features/collections/CollectionsScreen';
import { CollectibleSheet } from './features/collections/CollectibleSheet';
import { CaptureScreen } from './features/capture/CaptureScreen';
import { ProfileScreen } from './features/profile/ProfileScreen';
import { BoutiqueEditor } from './features/boutique/BoutiqueEditor';
import { SocialStudio } from './features/studio/SocialStudio';
import { WrappedPlayer } from './features/wrapped/WrappedPlayer';

function Toast() {
  const { state, actions } = useStore();
  useEffect(() => {
    if (!state.toast) return;
    const t = setTimeout(actions.clearToast, 2800);
    return () => clearTimeout(t);
  }, [state.toast, actions]);
  return (
    <div className="toast-slot" role="status" aria-live="polite">
      {state.toast && <div className="toast">{state.toast}</div>}
    </div>
  );
}

export function App() {
  const { state, actions } = useStore();

  // Scroll to top when switching tabs.
  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, [state.tab]);

  if (state.status === 'loading') {
    return (
      <div className="splash" aria-busy="true">
        <p className="display">My Life Boutique</p>
      </div>
    );
  }

  if (state.status === 'error') {
    return (
      <div className="splash">
        <p className="display-sm">Your boutique couldn’t open</p>
        <p className="muted">{state.error}</p>
        <p className="muted small">Private browsing can block saving. Try a normal window, then reload.</p>
      </div>
    );
  }

  if (!state.profile?.onboarded) {
    return (
      <div className="app">
        <ArtDefs />
        <Onboarding />
        <Toast />
      </div>
    );
  }

  return (
    <div className="app">
      <ArtDefs />
      <div key={state.tab} className="screen-fade">
        {state.tab === 'home' && <HomeScreen />}
        {state.tab === 'collections' && <CollectionsScreen />}
        {state.tab === 'capture' && <CaptureScreen />}
        {state.tab === 'profile' && <ProfileScreen />}
      </div>
      {state.sheet?.type === 'collectible' && <CollectibleSheet key={state.sheet.id} id={state.sheet.id} />}
      {state.sheet?.type === 'customize' && <CustomizeSheet />}
      {state.sheet?.type === 'editor' && state.room && <BoutiqueEditor />}
      {state.sheet?.type === 'studio' && <SocialStudio />}
      {state.sheet?.type === 'wrapped' && <WrappedPlayer />}
      <Toast />
      <TabBar current={state.tab} onChange={actions.go} />
    </div>
  );
}
