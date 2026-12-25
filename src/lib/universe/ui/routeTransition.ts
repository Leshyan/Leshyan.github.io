import type { UniverseEngine, UniverseRoute } from '../UniverseEngine';

export interface NavigationPreparationEvent extends Event {
  from?: URL;
  to?: URL;
  loader?: () => Promise<unknown>;
}

export const routeTransitionKey = 'nebula-route-transition';
export const paperRevealKey = 'nebula-paper-reveal';

export const isPostPath = (pathname: string) => pathname.startsWith('/posts/');

export const slugFromPath = (pathname: string) => isPostPath(pathname)
  ? decodeURIComponent(pathname.split('/').filter(Boolean).at(-1) ?? '')
  : null;

export const getRouteKind = (pathname = location.pathname): UniverseRoute => (
  isPostPath(pathname) ? 'post' : 'home'
);

export const getRouteSlug = (pathname = location.pathname) => slugFromPath(pathname);

export const clearReturnTransition = () => {
  delete document.documentElement.dataset.routeTransition;
  delete document.documentElement.dataset.indexReveal;
  try { window.sessionStorage.removeItem(routeTransitionKey); } catch {}
};

export const restoreReturnTransition = () => {
  if (getRouteKind() !== 'home') return false;
  try {
    if (window.sessionStorage.getItem(routeTransitionKey) !== 'return') return false;
    window.sessionStorage.removeItem(routeTransitionKey);
  } catch {
    return false;
  }
  document.documentElement.dataset.routeTransition = 'return';
  window.setTimeout(() => {
    if (document.documentElement.dataset.pageKind === 'home') {
      delete document.documentElement.dataset.routeTransition;
    }
  }, 2100);
  return true;
};

export const restoreSettledPaper = (persistentUniverse: boolean) => {
  if (!persistentUniverse || getRouteKind() !== 'home') return;
  try {
    if (window.sessionStorage.getItem(paperRevealKey) !== 'settled') return;
  } catch {
    return;
  }
  document.documentElement.dataset.paperReveal = 'settled';
};

export const resetFreshHomeTransition = (persistentUniverse: boolean) => {
  if (persistentUniverse || getRouteKind() !== 'home') return;
  delete document.documentElement.dataset.paperReveal;
  delete document.documentElement.dataset.routeTransition;
  delete document.documentElement.dataset.indexReveal;
  try {
    window.sessionStorage.removeItem(paperRevealKey);
    window.sessionStorage.removeItem(routeTransitionKey);
  } catch {}
};

export const applyFallbackState = () => {
  const route = getRouteKind();
  document.documentElement.dataset.pageKind = route;
  document.documentElement.dataset.universeUnavailable = 'true';
  document.documentElement.dataset.universeState = route === 'home' ? 'cover' : 'article';
};

export const wireNavigationGuard = (getEngine: () => UniverseEngine | undefined) => {
  if (window.__nebulaNavigationGuardWired) return;
  window.__nebulaNavigationGuardWired = true;

  document.addEventListener('astro:before-preparation', (rawEvent) => {
    const event = rawEvent as NavigationPreparationEvent;
    const engine = getEngine();
    if (!engine || !event.from || !event.to || typeof event.loader !== 'function') return;

    const fromPost = isPostPath(event.from.pathname);
    const toPost = isPostPath(event.to.pathname);
    if (fromPost === toPost) return;

    if (fromPost && !toPost) {
      document.documentElement.dataset.routeTransition = 'return';
      try { window.sessionStorage.setItem(routeTransitionKey, 'return'); } catch {}
      try { window.sessionStorage.setItem(paperRevealKey, 'settled'); } catch {}
    } else {
      clearReturnTransition();
    }

    const originalLoader = event.loader;
    const fromRoute = fromPost ? 'post' : 'home';
    const fromSlug = slugFromPath(event.from.pathname);
    event.loader = async () => {
      try {
        await originalLoader();
      } catch (error) {
        clearReturnTransition();
        engine.recoverNavigationFailure(fromRoute, fromSlug);
        throw error;
      }
    };
  });
};
