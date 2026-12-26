/**
 * Home-page states, published on <html data-universe-state> for the CSS:
 * cover (star field) → collapse (stars fall into the click) → bigbang (paper
 * bursts from the click) → index. Article pages carry no universe state.
 */
export type UniverseState =
  | 'cover'
  | 'collapse'
  | 'bigbang'
  | 'index';

const TRANSITIONS: Record<UniverseState, ReadonlySet<UniverseState>> = {
  cover: new Set(['collapse']),
  collapse: new Set(['bigbang']),
  bigbang: new Set(['index']),
  index: new Set(),
};

export class UniverseStateMachine {
  private current: UniverseState;

  constructor(initial: UniverseState) {
    this.current = initial;
  }

  get state() {
    return this.current;
  }

  canTransition(next: UniverseState) {
    return TRANSITIONS[this.current].has(next);
  }

  transition(next: UniverseState) {
    if (!this.canTransition(next)) {
      throw new Error(`Invalid universe transition: ${this.current} -> ${next}`);
    }
    this.current = next;
  }

  /** Jumps straight to a state, for routes that skip the cover (returning to the index). */
  force(next: UniverseState) {
    this.current = next;
  }
}
