import { getRouteKind } from './routeTransition';

const overlaps = (left: DOMRect, right: DOMRect) => (
  left.left < right.right
  && left.right > right.left
  && left.top < right.bottom
  && left.bottom > right.top
);

const contains = (parent: DOMRect, child: DOMRect, tolerance = 2) => (
  child.left >= parent.left - tolerance
  && child.right <= parent.right + tolerance
  && child.top >= parent.top - tolerance
  && child.bottom <= parent.bottom + tolerance
);

const containsVertically = (parent: DOMRect, child: DOMRect, tolerance = 2) => (
  child.top >= parent.top - tolerance
  && child.bottom <= parent.bottom + tolerance
);

export const wireEditorialAudit = () => {
  if (document.documentElement.dataset.editorialAuditWired) return;
  document.documentElement.dataset.editorialAuditWired = '1';

  const audit = () => {
    if (getRouteKind() !== 'home' || document.documentElement.dataset.universeState !== 'cosmos') return;
    const index = document.querySelector<HTMLElement>('#universe-index');
    if (!index) return;
    const cards = [...index.querySelectorAll<HTMLElement>('.universe-index__card')];
    const errors: string[] = [];
    const rowValue = (card: HTMLElement, name: string) => Number.parseFloat(getComputedStyle(card).getPropertyValue(name)) || 0;

    if (cards.length && rowValue(cards[0], '--card-row') > 2) {
      errors.push('excessive leading gap');
    }
    cards.forEach((card, cardIndex) => {
      const cardRect = card.getBoundingClientRect();
      const media = card.querySelector<HTMLElement>('.universe-index__media');
      const copy = card.querySelector<HTMLElement>('.universe-index__copy');
      const mark = card.querySelector<HTMLElement>('.universe-index__mark');
      if (media && !contains(cardRect, media.getBoundingClientRect())) {
        errors.push(`card ${cardIndex + 1} media escapes`);
      }
      if (copy && !contains(cardRect, copy.getBoundingClientRect())) {
        errors.push(`card ${cardIndex + 1} copy escapes`);
      }
      if (mark && !containsVertically(cardRect, mark.getBoundingClientRect())) {
        errors.push(`card ${cardIndex + 1} mark escapes vertically`);
      }
      if (media && copy && overlaps(media.getBoundingClientRect(), copy.getBoundingClientRect())) {
        errors.push(`card ${cardIndex + 1} media/copy`);
      }
      if (media && mark && overlaps(media.getBoundingClientRect(), mark.getBoundingClientRect())) {
        errors.push(`card ${cardIndex + 1} mark/media`);
      }
    });

    for (let left = 0; left < cards.length; left += 1) {
      for (let right = left + 1; right < cards.length; right += 1) {
        if (overlaps(cards[left].getBoundingClientRect(), cards[right].getBoundingClientRect())) {
          errors.push(`cards ${left + 1}/${right + 1}`);
        }
      }
    }
    for (let pair = 0; pair + 3 < cards.length; pair += 2) {
      const currentEnd = Math.max(
        rowValue(cards[pair], '--card-row') + rowValue(cards[pair], '--card-rows'),
        rowValue(cards[pair + 1], '--card-row') + rowValue(cards[pair + 1], '--card-rows'),
      );
      const nextStart = Math.min(rowValue(cards[pair + 2], '--card-row'), rowValue(cards[pair + 3], '--card-row'));
      if (nextStart > currentEnd + 2) errors.push(`band ${pair / 2 + 1} gap`);
    }

    document.documentElement.dataset.editorialAudit = errors.length ? 'error' : 'pass';
    document.documentElement.dataset.editorialAuditErrors = errors.join(' | ');
    if (errors.length) {
      console.error(`[Editorial layout audit] ${errors.join(', ')}`);
    }
  };

  const schedule = () => {
    window.requestAnimationFrame(() => window.requestAnimationFrame(audit));
  };
  const observer = new MutationObserver(schedule);
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ['data-universe-state', 'data-index-reveal'] });
  window.addEventListener('resize', schedule, { passive: true });
  schedule();
};
