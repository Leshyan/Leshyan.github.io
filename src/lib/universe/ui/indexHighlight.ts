export const wireIndexHighlight = () => {
  const index = document.querySelector<HTMLElement>('#universe-index');
  if (!index || index.dataset.highlightWired) return;
  index.dataset.highlightWired = '1';

  const slugFrom = (target: EventTarget | null): string | null => {
    const card = target instanceof Element ? target.closest('a.universe-index__card') : null;
    return card?.getAttribute('data-slug') ?? null;
  };
  const set = (slug: string | null) => window.__nebulaUniverse?.highlightStar(slug);

  index.addEventListener('mouseover', (event) => set(slugFrom(event.target)));
  index.addEventListener('mouseleave', () => set(null));
  index.addEventListener('focusin', (event) => set(slugFrom(event.target)));
  index.addEventListener('focusout', () => set(null));
};
