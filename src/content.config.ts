import { defineCollection, z } from 'astro:content';
import { file } from 'astro/loaders';

const bilingualText = z.object({
  lo: z.string().min(1),
  en: z.string().min(1),
});

const artworks = defineCollection({
  loader: file('./src/content/artworks/items.json'),
  schema: z.object({
    id: z.string().regex(/^[a-z0-9-]+$/),
    category: z.enum(['insurance', 'corporate', 'product', 'spatial']),
    categoryLabel: bilingualText,
    title: bilingualText,
    client: bilingualText,
    featured: z.boolean().default(false),
    thumbSrc: z.string().startsWith('/media/artwork/thumbs/'),
    fullSrc: z.string().startsWith('/media/artwork/full/'),
    width: z.number().int().positive(),
    height: z.number().int().positive(),
    year: z.number().int().min(2014).max(2030),
    sourceUrl: z.string().url().optional(),
  }),
});

const videos = defineCollection({
  loader: file('./src/content/videos/items.json'),
  schema: z.object({
    id: z.string().regex(/^[a-z0-9-]+$/),
    kind: z.enum(['local-mp4', 'drive-embed']),
    eyebrow: bilingualText,
    title: bilingualText,
    client: bilingualText,
    description: bilingualText,
    duration: z.string().min(1),
    year: z.number().int().min(2014).max(2030),
    aspect: z.enum(['vertical', 'landscape']),
    featured: z.boolean().default(false),
    videoSrc: z.string().optional(),
    driveId: z.string().optional(),
    posterSrc: z.string().min(1),
  }),
});

const chapters = defineCollection({
  loader: file('./src/content/chapters/story.json'),
  schema: z.object({
    id: z.string().min(1),
    index: z.number().int().min(1).max(6),
    code: z.string().min(1),
    label: bilingualText,
    eyebrow: bilingualText,
    heading: bilingualText,
    subheading: bilingualText.optional(),
    body: bilingualText,
    secondaryBody: bilingualText.optional(),
    ctaLabel: bilingualText.optional(),
    stickers: z
      .array(
        z.object({
          text: bilingualText,
          tone: z.enum(['yellow', 'orange', 'cream', 'espresso']),
          tilt: z.number(),
        })
      )
      .default([]),
    highlights: z
      .array(
        z.object({
          value: z.string().min(1),
          label: bilingualText,
        })
      )
      .default([]),
    claims: z.array(bilingualText).default([]),
  }),
});

const recipes = defineCollection({
  loader: file('./src/content/recipes/skills.json'),
  schema: z.object({
    id: z.string().min(1),
    number: z.string().min(2),
    title: bilingualText,
    tagline: bilingualText,
    description: bilingualText,
    level: z.number().int().min(1).max(5),
    maxLevel: z.number().int().default(5),
    inquiryType: z.enum(['video-editing', 'graphic-design', 'brand-identity', 'ai-workflow', 'other']),
    deliverables: z.array(bilingualText).min(1),
    tools: z.array(
      z.object({
        name: z.string().min(1),
        score: z.number().int().min(0).max(100),
      })
    ),
  }),
});

const faqs = defineCollection({
  loader: file('./src/content/faqs/items.json'),
  schema: z.object({
    id: z.string().min(1),
    order: z.number().int().min(1),
    question: bilingualText,
    answer: bilingualText,
    tag: bilingualText,
  }),
});

const experience = defineCollection({
  loader: file('./src/content/experience/items.json'),
  schema: z.object({
    id: z.string().min(1),
    kind: z.enum(['career', 'education', 'principle', 'testimonial']),
    order: z.number().int().min(1),
    period: bilingualText,
    organization: bilingualText,
    title: bilingualText,
    description: bilingualText,
    meta: bilingualText.optional(),
  }),
});

const clients = defineCollection({
  loader: file('./src/content/clients/items.json'),
  schema: z.object({
    id: z.string().min(1),
    name: bilingualText,
    sector: bilingualText,
    featured: z.boolean().default(true),
  }),
});

const certificates = defineCollection({
  loader: file('./src/content/certificates/items.json'),
  schema: z.object({
    id: z.string().min(1),
    issuer: bilingualText,
    title: bilingualText,
    description: bilingualText,
    issued: bilingualText,
    validThrough: bilingualText,
    imageSrc: z.string().startsWith('/media/certificates/'),
  }),
});

export const collections = {
  artworks,
  videos,
  chapters,
  recipes,
  faqs,
  experience,
  clients,
  certificates,
};
