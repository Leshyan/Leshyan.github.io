/** Topic labels. Each post names one in its frontmatter; the index prints it. */
export const THEME_IDS = ['research', 'engineering', 'notes', 'visual'] as const;

export type ThemeId = (typeof THEME_IDS)[number];
