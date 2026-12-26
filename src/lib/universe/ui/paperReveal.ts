/**
 * Calls onCovered once the paper circle bursting from (originX, originY) has
 * covered every viewport corner, so the index can appear on a fully white field.
 * The radius is read from the running clip-path animation; the animation's end
 * is the fallback. Stops silently when isActive() turns false (route changed).
 */
export const watchPaperCoverage = (
  paper: HTMLElement,
  originX: number,
  originY: number,
  isActive: () => boolean,
  onCovered: () => void,
) => {
  const requiredRadius = Math.max(
    ...[[0, 0], [window.innerWidth, 0], [0, window.innerHeight], [window.innerWidth, window.innerHeight]]
      .map(([x, y]) => Math.hypot(x - originX, y - originY)),
  );
  let done = false;

  const finish = () => {
    if (done) return;
    done = true;
    paper.removeEventListener('animationend', finish);
    if (isActive()) onCovered();
  };

  const check = () => {
    if (done) return;
    if (!isActive()) {
      done = true;
      paper.removeEventListener('animationend', finish);
      return;
    }
    const radius = Number(getComputedStyle(paper).clipPath.match(/^circle\(([-+]?\d*\.?\d+)px/)?.[1] ?? 0);
    if (radius >= requiredRadius) finish();
    else requestAnimationFrame(check);
  };

  paper.addEventListener('animationend', finish);
  requestAnimationFrame(check);
};
