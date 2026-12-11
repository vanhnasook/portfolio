export type Locale = 'lo' | 'en';

export interface BilingualText {
  lo: string;
  en: string;
}

export type PortraitVariantKey = 'studio' | 'halftone' | 'duotone' | 'noir';

export interface PortraitVariantAsset {
  key: PortraitVariantKey;
  avif: string;
  webp: string;
  png: string;
  label: BilingualText;
  badge: string;
}

export interface SlideMeta {
  id: string;
  number: string;
  code: string;
  label: BilingualText;
  quip: BilingualText;
  portraitVariant: PortraitVariantKey;
  theme: 'cream' | 'espresso' | 'vermilion';
}

export const PORTRAIT_VARIANTS: Record<PortraitVariantKey, PortraitVariantAsset> = {
  studio: {
    key: 'studio',
    avif: '/portrait/vanhnasook-cutout.avif',
    webp: '/portrait/vanhnasook-cutout.webp',
    png: '/portrait/vanhnasook-cutout.png',
    label: { lo: 'ສີຈິງສະຕູດິໂອ', en: 'Warm Studio' },
    badge: 'STUDIO',
  },
  halftone: {
    key: 'halftone',
    avif: '/portrait/vanhnasook-halftone.avif',
    webp: '/portrait/vanhnasook-halftone.webp',
    png: '/portrait/vanhnasook-halftone.png',
    label: { lo: 'ນິຕະຍາສານ CMYK', en: 'CMYK Halftone' },
    badge: 'CMYK',
  },
  duotone: {
    key: 'duotone',
    avif: '/portrait/vanhnasook-duotone.avif',
    webp: '/portrait/vanhnasook-duotone.webp',
    png: '/portrait/vanhnasook-duotone.png',
    label: { lo: 'ພິມສົ້ມ Riso', en: 'Riso Orange' },
    badge: 'RISO',
  },
  noir: {
    key: 'noir',
    avif: '/portrait/vanhnasook-noir.avif',
    webp: '/portrait/vanhnasook-noir.webp',
    png: '/portrait/vanhnasook-noir.png',
    label: { lo: 'ຟິມ Broadcast', en: 'Broadcast Noir' },
    badge: '35MM',
  },
};

export const STORY_SLIDE_META: readonly SlideMeta[] = [
  {
    id: 'hero',
    number: '01',
    code: 'SLIDE 01',
    label: { lo: 'ໜ້າປົກເປີດເລື່ອງ', en: 'Editorial Cover' },
    quip: {
      lo: 'ສະບາຍດີ! ຂ້ອຍແມ່ນ Vanhnasook — ເລື່ອນລົງເພື່ອເຂົ້າສູ່ເລື່ອງລາວ 7 ສະໄລຂອງຂ້ອຍ.',
      en: "Hi! I'm Vanhnasook — scroll down through my 7-slide visual story.",
    },
    portraitVariant: 'studio',
    theme: 'cream',
  },
  {
    id: 'story',
    number: '02',
    code: 'SLIDE 02',
    label: { lo: 'ຟິມ 35mm · 10+ ປີ', en: '35mm Story · 10+ Yrs' },
    quip: {
      lo: 'ກົດປ່ຽນມ້ວນຟິມເບິ່ງ 3 ຍຸກສຳຄັນ: ຈາກຫ້ອງສອນໄອທີ ສູ່ Broadcast TV 6 ປີ!',
      en: 'Click the filmstrip frames: from IT lab to 6 years on Broadcast TV!',
    },
    portraitVariant: 'duotone',
    theme: 'cream',
  },
  {
    id: 'recipe',
    number: '03',
    code: 'SLIDE 03',
    label: { lo: 'ສະໝອງ Creative 4 ດ້ານ', en: 'Creative Brain' },
    quip: {
      lo: 'ເອົາເມົ້າຊີ້ໃສ່ແຕ່ລະສ່ວນປະສົມ — ທັງ 4 ທັກສະນີ້ເຮັດວຽກຮ່ວມກັນໃນຫົວຂ້ອຍ!',
      en: 'Hover any ingredient — all 4 studio disciplines connect inside one head!',
    },
    portraitVariant: 'halftone',
    theme: 'cream',
  },
  {
    id: 'works',
    number: '04',
    code: 'SLIDE 04',
    label: { lo: 'ຫໍສະແດງ 44 Artworks', en: 'Curated 44 Works' },
    quip: {
      lo: 'ຄັດງານຈິງ 44 ຊິ້ນມາໃຫ້ຊົມ — ລອງກົດກັ່ນຕອງໝວດ ຫຼື ຄລິກຂະຫຍາຍໄດ້ເລີຍ!',
      en: '44 real client artworks curated — filter by category or click to inspect!',
    },
    portraitVariant: 'halftone',
    theme: 'cream',
  },
  {
    id: 'video-reels',
    number: '05',
    code: 'SLIDE 05',
    label: { lo: 'ຫ້ອງຕັດຕໍ່ Broadcast', en: 'Broadcast Room' },
    quip: {
      lo: 'ຍິນດີຕ້ອນຮັບສູ່ຫ້ອງຕັດຕໍ່ CAM-A! ກົດຫຼິ້ນ MP4 Reel ໄດ້ທັນທີບໍ່ເສຍຕຳແໜ່ງ.',
      en: 'Welcome to CAM-A Edit Suite! Play any MP4 reel right on stage.',
    },
    portraitVariant: 'noir',
    theme: 'espresso',
  },
  {
    id: 'why',
    number: '06',
    code: 'SLIDE 06',
    label: { lo: 'ຈຸດແຂງ & ຖາມ-ຕອບ', en: 'Manifesto & FAQ' },
    quip: {
      lo: 'ຂ້ອຍນັ່ງຕອບທຸກຄຳຖາມຢູ່ບ່ອນນີ້ແລ້ວ — ລອງຄລິກເປີດຂໍ້ທີ່ທ່ານສົງໄສເບິ່ງ!',
      en: "I'm right here answering every client question — open any FAQ below!",
    },
    portraitVariant: 'studio',
    theme: 'vermilion',
  },
  {
    id: 'contact',
    number: '07',
    code: 'SLIDE 07',
    label: { lo: 'ໂປສກາດຕິດຕໍ່ & Loop', en: 'Postcard & Loop' },
    quip: {
      lo: 'ສົ່ງໂຈດມາລົມກັນໄດ້ເລີຍ — ພ້ອມປັ້ນແບຣນ ແລະ ວິດີໂອໃຫ້ທ່ານປີ 2026!',
      en: "Drop your brief — I'm ready to craft your brand or film in 2026!",
    },
    portraitVariant: 'duotone',
    theme: 'cream',
  },
] as const;

export const FILTER_DIRECTOR_QUIPS: Record<string, BilingualText> = {
  featured: {
    lo: '“ນີ້ແມ່ນ 10 ຊິ້ນເດັ່ນທີ່ຂ້ອຍພູມໃຈທີ່ສຸດ — ຄົບທັງປະກັນໄພ, ແບຣນ ແລະ 3D!”',
    en: '“My 10 signature pieces — spanning insurance, brand identity, and 3D!”',
  },
  insurance: {
    lo: '“ງານປະກັນໄພຕ້ອງປ່ຽນຂໍ້ມູນຍາກໆໃຫ້ອ່ານງ່າຍໃນ 3 ວິນາທີ — ລອງຄລິກເບິ່ງ!”',
    en: '“Insurance visuals must turn complex policies into 3-second clarity!”',
  },
  corporate: {
    lo: '“ແບຣນອົງກອນຕ້ອງເບິ່ງໜ້າເຊື່ອຖື ທັງເທິງໜ້າຈໍມືຖື ແລະ ປ້າຍກອງປະຊຸມໃຫຍ່.”',
    en: '“Corporate brands must look authoritative from mobile feeds to stage backdrops.”',
  },
  product: {
    lo: '“ໂປສເຕີສິນຄ້າ ແລະ ແພັກເກັດຈິ້ງ ທີ່ເຮັດໃຫ້ລູກຄ້າຢຸດນິ້ວໂປ້ແລ້ວຢາກຊື້!”',
    en: '“Product ads & packaging designed to stop the thumb and drive action!”',
  },
  spatial: {
    lo: '“ຈາກ 2D ສູ່ພື້ນທີ່ 3D — ອອກແບບບູດງານວາງສະແດງໃຫ້ເດັ່ນແຕ່ໄກ.”',
    en: '“From 2D to 3D space — exhibition booths engineered to stand out across the hall.”',
  },
  all: {
    lo: '“ເປີດໝົດກຸ 44 ຜົນງານຈິງ! ກົດປ່ຽນໜ້າ ຫຼື ຄລິກຊູມເບິ່ງລາຍລະອຽດໄດ້ເລີຍ.”',
    en: '“All 44 real client artworks unlocked — paginate or click any piece to inspect.”',
  },
};

export const RECIPE_BRAIN_NOTES: Record<string, BilingualText> = {
  'broadcast-video': {
    lo: 'CAM-A · ຕັດຈັງຫວະຄົມ 24/60fps',
    en: 'CAM-A · Razor 24/60fps Cuts',
  },
  'brand-identity': {
    lo: 'LOGO GRID · ລະບົບແບຣນຄົບຊຸດ',
    en: 'LOGO GRID · Cohesive Identity',
  },
  'packaging-posters': {
    lo: 'CMYK 300DPI · ພ້ອມສົ່ງໂຮງພິມ',
    en: 'CMYK 300DPI · Press-Ready Craft',
  },
  'motion-3d-ai': {
    lo: 'KEYFRAME · ໂມຊັນ & ບູດ 3D',
    en: 'KEYFRAME · Motion & 3D Space',
  },
};

export const SITE = {
  wordmark: 'VANHNASOOK',
  shortMark: 'VS',
  fullName: 'Vanhnasook Chanthamith',
  role: {
    lo: 'ນັກຕັດຕໍ່ວິດີໂອ & ນັກອອກແບບກຣາຟິກ',
    en: 'Video Editor & Graphic Designer',
  },
  title: {
    lo: 'VANHNASOOK — ນັກຕັດຕໍ່ວິດີໂອ ແລະ ນັກອອກແບບກຣາຟິກ · ວຽງຈັນ',
    en: 'VANHNASOOK — Personal Storytelling Portfolio · Video Editor & Graphic Designer',
  },
  description: {
    lo: 'ເລື່ອງລາວ 7 ສະໄລ ແລະ ຜົນງານຈິງຂອງ Vanhnasook Chanthamith ນັກຕັດຕໍ່ວິດີໂອ ແລະ ນັກອອກແບບກຣາຟິກ ປະສົບການ 10+ ປີ ໃນນະຄອນຫຼວງວຽງຈັນ, ສປປ ລາວ.',
    en: '7-slide interactive storytelling portfolio of Vanhnasook Chanthamith — 10+ years cutting broadcast video, motion reels, brand identities, and campaigns in Vientiane, Laos.',
  },
  landing: {
    title: {
      lo: 'VANHNASOOK — ວິດີໂອ, ແບຣນ & ງານພິມ 3D · ວຽງຈັນ',
      en: 'VANHNASOOK — Video, Brand & 3D Print Landing · Vientiane',
    },
    description: {
      lo: 'ໜ້າ Landing Page 3D ຂອງ Vanhnasook Chanthamith ນັກຕັດຕໍ່ວິດີໂອ ແລະ ນັກອອກແບບກຣາຟິກ ປະສົບການ 10+ ປີ ໃນນະຄອນຫຼວງວຽງຈັນ.',
      en: '3D landing page for Vanhnasook Chanthamith — Video Editor & Graphic Designer with 10+ years of experience in Vientiane, Laos.',
    },
  },
  availability: {
    lo: 'ພ້ອມຮັບງານ · 2026',
    en: 'Available · 2026',
  },
  location: {
    lo: 'ເມືອງໄຊທານີ, ນະຄອນຫຼວງວຽງຈັນ, ລາວ · UTC+7',
    en: 'Xaythany, Vientiane Capital, Laos · UTC+7',
  },
  languages: [
    { name: { lo: 'ລາວ', en: 'Lao' }, level: { lo: 'ພາສາແມ່', en: 'Native' } },
    { name: { lo: 'ໄທ', en: 'Thai' }, level: { lo: 'ດີຫຼາຍ', en: 'Advanced' } },
    { name: { lo: 'ອັງກິດ', en: 'English' }, level: { lo: 'ປານກາງ', en: 'Intermediate' } },
  ],
  contact: {
    email: 'vanhnasook@gmail.com',
    phoneDisplay: '+856 20 7770 7052',
    phoneHref: 'tel:+8562077707052',
    whatsappHref: 'https://wa.me/8562077707052',
    drivePortfolioUrl: 'https://drive.google.com/drive/folders/17YR-wXOFI4YC_FpSqBNZ6PFxViMzUyYe',
    cvUrl: 'https://drive.google.com/file/d/1pb3yrC9783U73FHHQemNhdmIM9v_BEQ5/view?usp=sharing',
    responseTime: {
      lo: 'ຕອບກັບພາຍໃນ 2 ວັນເຮັດວຽກ · ຮອງຮັບພາສາລາວ, ໄທ ແລະ ອັງກິດ',
      en: 'Usually replies within 2 working days · Lao, Thai, or English',
    },
  },
  portrait: {
    avif: '/portrait/vanhnasook-cutout.avif',
    webp: '/portrait/vanhnasook-cutout.webp',
    png: '/portrait/vanhnasook-cutout.png',
    fullPng: '/portrait/vanhnasook-cutout-full.png',
    badgeAvif: '/portrait/vanhnasook-badge.avif',
    badgeWebp: '/portrait/vanhnasook-badge.webp',
    badgePng: '/portrait/vanhnasook-badge.png',
    variants: PORTRAIT_VARIANTS,
    alt: {
      lo: 'ຮູບ Portrait ຕົວຈິງຂອງ Vanhnasook Chanthamith',
      en: 'Portrait cutout of Vanhnasook Chanthamith',
    },
  },
  navItems: [
    { id: 'story', href: '#story', label: { lo: 'ເລື່ອງລາວ', en: 'Story' } },
    { id: 'recipe', href: '#recipe', label: { lo: 'ທັກສະ', en: 'Craft' } },
    { id: 'works', href: '#works', label: { lo: 'ຜົນງານ', en: 'Work' } },
    { id: 'video-reels', href: '#video-reels', label: { lo: 'ວິດີໂອ', en: 'Reels' } },
    { id: 'contact', href: '#contact', label: { lo: 'ຕິດຕໍ່', en: 'Contact' } },
  ],
} as const;
