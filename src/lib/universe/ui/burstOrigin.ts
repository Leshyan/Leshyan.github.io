import type { UniverseRoute } from '../UniverseEngine';
import { paperRevealKey } from './routeTransition';

export const wireBurstOrigin = (getRouteKind: () => UniverseRoute) => {
  const canvas = document.querySelector<HTMLCanvasElement>('#universe-canvas');
  if (!canvas || canvas.dataset.burstOriginWired) return;
  canvas.dataset.burstOriginWired = '1';

  const revealIndexWhenPaperCoversViewport = (originX: number, originY: number) => {
    const paper = document.querySelector<HTMLElement>('#index-paper-layer');
    if (!paper) return;
    const corners: [number, number][] = [
      [0, 0],
      [window.innerWidth, 0],
      [0, window.innerHeight],
      [window.innerWidth, window.innerHeight],
    ];
    const requiredRadius = Math.max(
      ...corners.map(([x, y]) => Math.hypot(x - originX, y - originY)),
    );

    const checkCoverage = () => {
      if (getRouteKind() !== 'home') return;
      const clipPath = getComputedStyle(paper).clipPath;
      const radius = Number(clipPath.match(/^circle\(([-+]?\d*\.?\d+)px/)?.[1] ?? 0);
      if (radius >= requiredRadius) {
        document.documentElement.dataset.indexReveal = 'ready';
        return;
      }
      window.requestAnimationFrame(checkCoverage);
    };

    window.requestAnimationFrame(checkCoverage);
  };

  document.addEventListener('nebula:bigbang-start', () => {
    if (document.documentElement.dataset.paperReveal === 'pending') {
      document.documentElement.dataset.paperReveal = 'burst';
    }
  });

  canvas.addEventListener('click', (event) => {
    if (getRouteKind() !== 'home' || window.__nebulaUniverse?.state !== 'cover') return;
    document.documentElement.style.setProperty('--burst-x', `${event.clientX}px`);
    document.documentElement.style.setProperty('--burst-y', `${event.clientY}px`);
    document.documentElement.dataset.paperReveal = 'pending';
    delete document.documentElement.dataset.indexReveal;
    revealIndexWhenPaperCoversViewport(event.clientX, event.clientY);
    window.setTimeout(() => {
      document.documentElement.dataset.paperReveal = 'settled';
      try { window.sessionStorage.setItem(paperRevealKey, 'settled'); } catch {}
    }, 2300);
  }, { passive: true });
};
