import { UniverseEngine } from '../UniverseEngine';
import { UniverseStateMachine } from '../core/UniverseStateMachine';
import { watchPaperCoverage } from './paperReveal';
import { applyReturnTransition, getRouteKind, wireNavigationGuard } from './routeTransition';

const root = document.documentElement;
const machine = new UniverseStateMachine('cover');
let engine: UniverseEngine | null = null;
/* The cover plays once per document load, and only if that load is the home page.
   Every later visit to the index (client-side navigation) shows it directly. */
let coverPending = true;

const publish = () => {
  root.dataset.universeState = machine.state;
};

const stopCover = () => {
  engine?.dispose();
  engine = null;
};

const showIndex = () => {
  stopCover();
  machine.force('index');
  publish();
};

const playCover = (shell: HTMLElement) => {
  const paper = shell.querySelector<HTMLElement>('#index-paper-layer');
  publish();
  try {
    let originX = window.innerWidth / 2;
    let originY = window.innerHeight / 2;
    engine = new UniverseEngine(shell, {
      onCollapseStart(clientX, clientY) {
        originX = clientX;
        originY = clientY;
        root.style.setProperty('--burst-x', `${clientX}px`);
        root.style.setProperty('--burst-y', `${clientY}px`);
        machine.transition('collapse');
        publish();
      },
      onCollapseEnd() {
        stopCover();
        machine.transition('bigbang');
        publish();
        const bursting = () => getRouteKind() === 'home' && machine.state === 'bigbang';
        if (!paper) {
          showIndex();
          return;
        }
        watchPaperCoverage(paper, originX, originY, bursting, () => {
          machine.transition('index');
          publish();
        });
      },
    });
    engine.start();
  } catch (error) {
    // Without WebGL there is no cover to play: go straight to the index.
    console.error('The cover star field could not start; showing the index.', error);
    showIndex();
  }
};

const applyRoute = () => {
  const shell = document.querySelector<HTMLElement>('#universe-shell');
  if (!shell) return;
  applyReturnTransition();
  const route = getRouteKind();
  const playNow = coverPending && route === 'home';
  coverPending = false;

  if (route === 'post') {
    stopCover();
    delete root.dataset.universeState;
  } else if (playNow) {
    playCover(shell);
  } else {
    showIndex();
  }
};

export function bootUniverseShell() {
  wireNavigationGuard();
  // after-swap runs before the new document is painted, and Astro has just
  // replaced <html>'s attributes: re-publish the state before CSS sees it.
  document.addEventListener('astro:after-swap', applyRoute);
  applyRoute();
}
