export type UniverseRoute = 'home' | 'post';

interface NavigationPreparationEvent extends Event {
  from?: URL;
  to?: URL;
  loader?: () => Promise<unknown>;
}

const isPostPath = (pathname: string) => pathname.startsWith('/posts/');

export const getRouteKind = (pathname = location.pathname): UniverseRoute => (
  isPostPath(pathname) ? 'post' : 'home'
);

/* Article → index is a "return": the article type fades out before the swap and
   the index type comes back more slowly after it. The marker lives on <html>,
   which Astro replaces on swap, so it is kept here and re-applied. */
let returning = false;

const setReturning = (value: boolean) => {
  returning = value;
  applyReturnTransition();
};

export const applyReturnTransition = () => {
  if (returning) document.documentElement.dataset.routeTransition = 'return';
  else delete document.documentElement.dataset.routeTransition;
};

export const wireNavigationGuard = () => {
  document.addEventListener('astro:before-preparation', (rawEvent) => {
    const event = rawEvent as NavigationPreparationEvent;
    if (!event.from || !event.to || typeof event.loader !== 'function') return;

    const fromPost = isPostPath(event.from.pathname);
    if (fromPost === isPostPath(event.to.pathname)) return;
    setReturning(fromPost);

    // If the next document cannot be loaded, the article stays mounted: undo its fade-out.
    const originalLoader = event.loader;
    event.loader = async () => {
      try {
        await originalLoader();
      } catch (error) {
        setReturning(false);
        throw error;
      }
    };
  });
};
