import { UniverseEngine } from '../UniverseEngine';
import { wireBurstOrigin } from './burstOrigin';
import { wireEditorialAudit } from './editorialAudit';
import { wireIndexHighlight } from './indexHighlight';
import {
  applyFallbackState,
  getRouteKind,
  getRouteSlug,
  resetFreshHomeTransition,
  restoreReturnTransition,
  restoreSettledPaper,
  wireNavigationGuard,
} from './routeTransition';

export function bootUniverseShell() {
  const boot = () => {
    const shell = document.querySelector<HTMLElement>('#universe-shell');
    if (!shell || !window.__NEBULA_CONTENT__) return;
    const persistentUniverse = Boolean(window.__nebulaUniverse);
    resetFreshHomeTransition(persistentUniverse);
    restoreReturnTransition();
    if (window.__nebulaUniverseUnavailable) {
      applyFallbackState();
      return;
    }

    if (!window.__nebulaUniverse) {
      try {
        window.__nebulaUniverse = new UniverseEngine(shell, {
          content: window.__NEBULA_CONTENT__,
          initialRoute: getRouteKind(),
          initialSlug: getRouteSlug(),
        });
        delete document.documentElement.dataset.universeUnavailable;
        window.__nebulaUniverse.start();
      } catch (error) {
        console.error('Nebula universe could not start; using the content fallback.', error);
        window.__nebulaUniverseUnavailable = true;
        applyFallbackState();
        return;
      }
    }

    restoreSettledPaper(persistentUniverse);
    window.__nebulaUniverse.handleRoute(getRouteKind(), getRouteSlug());
  };

  wireNavigationGuard(() => window.__nebulaUniverse);
  wireIndexHighlight();
  wireEditorialAudit();
  wireBurstOrigin(getRouteKind);
  boot();

  if (!window.__nebulaPageLoadWired) {
    window.__nebulaPageLoadWired = true;
    // after-swap runs before the new page is painted. Re-assert the persistent
    // engine state immediately so route-level CSS never sees a transient state-less document.
    document.addEventListener('astro:after-swap', boot);
    document.addEventListener('astro:page-load', boot);
  }
}
