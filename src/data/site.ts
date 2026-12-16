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
    label: { lo: 'ພາບຖ່າຍສະຕູດິໂອ', en: 'Studio Portrait' },
    badge: 'STUDIO',
  },
  halftone: {
    key: 'halftone',
    avif: '/portrait/vanhnasook-halftone.avif',
    webp: '/portrait/vanhnasook-halftone.webp',
    png: '/portrait/vanhnasook-halftone.png',
    label: { lo: 'ສິ່ງພິມ CMYK', en: 'CMYK Print' },
    badge: 'CMYK',
  },
  duotone: {
    key: 'duotone',
    avif: '/portrait/vanhnasook-duotone.avif',
    webp: '/portrait/vanhnasook-duotone.webp',
    png: '/portrait/vanhnasook-duotone.png',
    label: { lo: 'ໂທນສີສົ້ມ Riso', en: 'Riso Duotone' },
    badge: 'RISO',
  },
  noir: {
    key: 'noir',
    avif: '/portrait/vanhnasook-noir.avif',
    webp: '/portrait/vanhnasook-noir.webp',
    png: '/portrait/vanhnasook-noir.png',
    label: { lo: 'ຟິມໂທລະທັດ 35mm', en: 'Broadcast Monochrome' },
    badge: '35MM',
  },
};

export const STORY_SLIDE_META: readonly SlideMeta[] = [
  {
    id: 'hero',
    number: '01',
    code: 'SLIDE 01',
    label: { lo: 'ໜ້າປົກແນະນຳຕົວ', en: 'Editorial Cover' },
    quip: {
      lo: 'ຍິນດີຕ້ອນຮັບສູ່ແຟ້ມຜົນງານຂອງ Vanhnasook — ເຊີນເລື່ອນຊົມເລື່ອງລາວທັງ 7 ບົດ.',
      en: 'Welcome to Vanhnasook’s portfolio — scroll to explore the 7-chapter story.',
    },
    portraitVariant: 'studio',
    theme: 'cream',
  },
  {
    id: 'story',
    number: '02',
    code: 'SLIDE 02',
    label: { lo: 'ຟິມ 35mm · ປະສົບການ 10+ ປີ', en: '35mm Archive · 10+ Yrs' },
    quip: {
      lo: 'ເລືອກຊົມ 3 ຊ່ວງໄລຍະສຳຄັນ: ຈາກຫ້ອງສອນໄອທີ ສູ່ວຽກຕັດຕໍ່ໂທລະທັດ 6 ປີເຕັມ.',
      en: 'Explore three career eras: from IT instruction to 6 years in broadcast television.',
    },
    portraitVariant: 'duotone',
    theme: 'cream',
  },
  {
    id: 'recipe',
    number: '03',
    code: 'SLIDE 03',
    label: { lo: '4 ຄວາມຊ່ຽວຊານຫຼັກ', en: 'Core Capabilities' },
    quip: {
      lo: 'ເລືອກເບິ່ງແຕ່ລະຂະແໜງວິຊາຊີບ — ທັງ 4 ທັກສະປະສານກັນເປັນລະບົບດຽວ.',
      en: 'Inspect each discipline — four core capabilities integrated into one studio workflow.',
    },
    portraitVariant: 'halftone',
    theme: 'cream',
  },
  {
    id: 'works',
    number: '04',
    code: 'SLIDE 04',
    label: { lo: 'ຫໍສະແດງ 48 ຜົນງານ', en: '48 Curated Works' },
    quip: {
      lo: 'ລວບລວມ 48 ຜົນງານຕົວຈິງຈາກລູກຄ້າ — ສາມາດກັ່ນຕອງຕາມໝວດ ຫຼື ຄລິກເພື່ອຂະຫຍາຍ.',
      en: '48 commissioned client artworks — filter by category or click any piece to inspect.',
    },
    portraitVariant: 'halftone',
    theme: 'cream',
  },
  {
    id: 'video-reels',
    number: '05',
    code: 'SLIDE 05',
    label: { lo: 'ຫ້ອງຕັດຕໍ່ Broadcast', en: 'Broadcast Suite' },
    quip: {
      lo: 'ຫ້ອງຕັດຕໍ່ CAM-A — ສາມາດກົດຮັບຊົມວິດີໂອ MP4 ໄດ້ທັນທີໂດຍບໍ່ເສຍຕຳແໜ່ງໜ້າຈໍ.',
      en: 'CAM-A Edit Suite — play any MP4 reel directly without losing your scroll position.',
    },
    portraitVariant: 'noir',
    theme: 'espresso',
  },
  {
    id: 'why',
    number: '06',
    code: 'SLIDE 06',
    label: { lo: 'ຫຼັກການເຮັດວຽກ & ຖາມ-ຕອບ', en: 'Standards & FAQ' },
    quip: {
      lo: 'ຄຳຕອບທີ່ຊັດເຈນສຳລັບທຸກຂໍ້ສົງໄສ — ຄລິກເລືອກອ່ານລາຍລະອຽດແຕ່ລະຫົວຂໍ້ໄດ້ເລີຍ.',
      en: 'Clear answers to common project questions — select any topic below to read.',
    },
    portraitVariant: 'studio',
    theme: 'vermilion',
  },
  {
    id: 'contact',
    number: '07',
    code: 'SLIDE 07',
    label: { lo: 'ຂໍ້ມູນຕິດຕໍ່ & ບົດສະຫຼຸບ', en: 'Contact & Closing' },
    quip: {
      lo: 'ຍິນດີໃຫ້ຄຳປຶກສາ ແລະ ພ້ອມຮ່ວມພັດທະນາພາບລັກແບຣນ ແລະ ວິດີໂອໃຫ້ອົງກອນຂອງທ່ານ.',
      en: 'Ready to collaborate on your brand identity or film production in 2026.',
    },
    portraitVariant: 'duotone',
    theme: 'cream',
  },
] as const;

export const FILTER_DIRECTOR_QUIPS: Record<string, BilingualText> = {
  featured: {
    lo: '“ຜົນງານຄັດສັນ 14 ລາຍການເດັ່ນ — ຄອບຄຸມທັງວຽກປະກັນໄພ, ອັດຕະລັກແບຣນ ແລະ ງານ 3D.”',
    en: '“Fourteen signature commissions spanning insurance campaigns, brand identity, and 3D space.”',
  },
  insurance: {
    lo: '“ສື່ປະກັນໄພຕ້ອງສື່ສານຂໍ້ມູນທີ່ຊັບຊ້ອນໃຫ້ເຂົ້າໃຈງ່າຍ ແລະ ໜ້າເຊື່ອຖືພາຍໃນ 3 ວິນາທີ.”',
    en: '“Insurance campaigns must distill complex coverage into 3-second visual clarity.”',
  },
  corporate: {
    lo: '“ພາບລັກອົງກອນຕ້ອງມີຄວາມສະຫງ່າງາມ ແລະ ໜ້າເຊື່ອຖື ທັງເທິງໜ້າຈໍມືຖື ແລະ ປ້າຍກອງປະຊຸມ.”',
    en: '“Corporate identities must carry authority from mobile screens to stage backdrops.”',
  },
  product: {
    lo: '“ສື່ໂຄສະນາສິນຄ້າ ແລະ ບັນຈຸພັນ ທີ່ອອກແບບມາເພື່ອດຶງດູດສາຍຕາ ແລະ ສົ່ງເສີມການຕັດສິນໃຈຊື້.”',
    en: '“Product campaigns and packaging crafted to capture attention and drive conversion.”',
  },
  spatial: {
    lo: '“ຈາກແນວຄິດ 2D ສູ່ພື້ນທີ່ 3D — ອອກແບບບູດວາງສະແດງໃຫ້ໂດດເດັ່ນ ແລະ ສ້າງຄວາມປະທັບໃຈ.”',
    en: '“From 2D concept to 3D space — exhibition booths engineered to stand out across the hall.”',
  },
  all: {
    lo: '“ລວບລວມຄົບທັງ 48 ຜົນງານຕົວຈິງ — ສາມາດປ່ຽນໜ້າ ຫຼື ຄລິກຂະຫຍາຍເພື່ອກວດກາລາຍລະອຽດ.”',
    en: '“All 48 commissioned artworks — paginate or click any piece for full-resolution inspection.”',
  },
};

export const RECIPE_BRAIN_NOTES: Record<string, BilingualText> = {
  'broadcast-video': {
    lo: 'CAM-A · ຕັດຕໍ່ຈັງຫວະຄົມຊັດ 24/60fps',
    en: 'CAM-A · Precision 24/60fps Editing',
  },
  'brand-identity': {
    lo: 'LOGO GRID · ລະບົບອັດຕະລັກແບຣນຄົບຊຸດ',
    en: 'LOGO GRID · Cohesive Brand Systems',
  },
  'packaging-posters': {
    lo: 'CMYK 300DPI · ມາດຕະຖານສົ່ງໂຮງພິມ',
    en: 'CMYK 300DPI · Press-Ready Production',
  },
  'motion-3d-ai': {
    lo: 'KEYFRAME · ໂມຊັນກຣາຟິກ & ບູດ 3D',
    en: 'KEYFRAME · Motion & 3D Exhibition',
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
    lo: 'VANHNASOOK — ຜູ້ຊ່ຽວຊານດ້ານການຕັດຕໍ່ວິດີໂອ ແລະ ອອກແບບກຣາຟິກ · ນະຄອນຫຼວງວຽງຈັນ',
    en: 'VANHNASOOK — Video Editor & Graphic Designer · Vientiane, Laos',
  },
  description: {
    lo: 'ແຟ້ມຜົນງານຂອງ Vanhnasook Chanthamith ນັກຕັດຕໍ່ວິດີໂອ ແລະ ນັກອອກແບບກຣາຟິກ ປະສົບການຫຼາຍກວ່າ 10 ປີ ໃນນະຄອນຫຼວງວຽງຈັນ, ສປປ ລາວ.',
    en: 'Portfolio of Vanhnasook Chanthamith — Video Editor & Graphic Designer with 10+ years of experience in broadcast media, brand identity, and print in Vientiane, Laos.',
  },
  landing: {
    title: {
      lo: 'VANHNASOOK — ບໍລິການຕັດຕໍ່ວິດີໂອ, ອອກແບບແບຣນ & ສື່ສິ່ງພິມ 3D · ວຽງຈັນ',
      en: 'VANHNASOOK — Video Production, Brand Identity & 3D Print · Vientiane',
    },
    description: {
      lo: 'ບໍລິການຕັດຕໍ່ວິດີໂອ, ອອກແບບອັດຕະລັກແບຣນ ແລະ ສື່ສິ່ງພິມຄົບວົງຈອນ ໂດຍ Vanhnasook Chanthamith ປະສົບການ 10+ ປີ ໃນນະຄອນຫຼວງວຽງຈັນ.',
      en: 'Professional video editing, brand identity, and press-ready print & 3D exhibition design by Vanhnasook Chanthamith in Vientiane, Laos.',
    },
  },
  availability: {
    lo: 'ພ້ອມຮັບວຽກໂຄງການໃໝ່ · 2026',
    en: 'Available for Commissions · 2026',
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
      lo: 'ຕອບກັບພາຍໃນ 1–2 ວັນເຮັດວຽກ · ຮອງຮັບພາສາລາວ, ໄທ ແລະ ອັງກິດ',
      en: 'Response within 1–2 business days · Lao, Thai & English',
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
      lo: 'ພາບຖ່າຍຂອງ Vanhnasook Chanthamith',
      en: 'Portrait of Vanhnasook Chanthamith',
    },
  },
  navItems: [
    { id: 'story', href: '#story', label: { lo: 'ປະສົບການ', en: 'Profile' } },
    { id: 'recipe', href: '#recipe', label: { lo: 'ຄວາມຊ່ຽວຊານ', en: 'Capabilities' } },
    { id: 'works', href: '#works', label: { lo: 'ຜົນງານ', en: 'Portfolio' } },
    { id: 'video-reels', href: '#video-reels', label: { lo: 'ວິດີໂອ', en: 'Videos' } },
    { id: 'contact', href: '#contact', label: { lo: 'ຕິດຕໍ່', en: 'Contact' } },
  ],
} as const;
