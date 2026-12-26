import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';
import { THEME_IDS } from './data/themes';

const posts = defineCollection({
  loader: glob({ base: './src/content/posts', pattern: '*.md' }),
  schema: ({ image }) => z.object({
    // A post without a title is an image note: one image and a short text.
    // Its one-sentence description then stands in for the title everywhere.
    title: z.string().min(1).optional(),
    description: z.string(),
    theme: z.enum(THEME_IDS),
    published: z.coerce.date(),
    // Optional index image, relative to the post file. Its shape on the index
    // is read from the file's own dimensions, so there is nothing to keep in sync.
    media: z.object({
      src: image(),
      alt: z.string(),
    }).optional(),
  }).refine((post) => post.title !== undefined || post.media !== undefined, {
    message: 'A post without a title is an image note and needs media.',
    path: ['media'],
  }),
});

export const collections = { posts };
