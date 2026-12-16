/**
 * Central site configuration. Reads public contact details from env so the
 * client can build tel:/wa.me links. Swap real values in .env.local later.
 */

export const siteConfig = {
  name:
    process.env.NEXT_PUBLIC_SITE_NAME ??
    'Shree Vishwa Mangalya Ayurvedic & Panchakarma Clinic',
  // Full official Google Business name — used for local-SEO exact match.
  legalName:
    'Shree Vishwa Mangalya Ayurvedic And Panchakarma And Aarogya Rakshak Immunity Family Clinic',
  shortName: 'Shree VishwaMangalya',
  nameDevanagari: '',
  tagline: 'Authentic Ayurvedic & Panchakarma Healing',
  url: (process.env.NEXT_PUBLIC_SITE_URL || 'https://shreevishwamangalyaayurveda.com').replace(/[\uFEFF\u200B-\u200D]/g, '').trim(),
  whatsappNumber: (process.env.NEXT_PUBLIC_WHATSAPP_NUMBER || '919702402183').replace(/\D/g, ''),
  phoneNumber: process.env.NEXT_PUBLIC_PHONE_NUMBER ?? '+91 97024 02183',
  email: process.env.NEXT_PUBLIC_CLINIC_EMAIL ?? 'shreevishwamangalya@gmail.com',
  mapsEmbedUrl:
    process.env.NEXT_PUBLIC_GOOGLE_MAPS_EMBED_URL ??
    'https://maps.google.com/maps?q=Shree%20Vishwa%20Mangalya%20Ayurvedic%20Clinic%2C%20Chitpavan%20Brahman%20Sangh%20Building%2C%20Nikadwari%20Ln%2C%20Khotachiwadi%2C%20Ambewadi%2C%20Girgaon%2C%20Mumbai%2C%20Maharashtra%20400004&output=embed',
  mapsDirectionsUrl:
    process.env.NEXT_PUBLIC_GOOGLE_MAPS_DIRECTIONS_URL ??
    'https://maps.app.goo.gl/mudnBSUZMQdAr2U38',
  address:
    'Chittapavan Brahman Sangh, Nikadwari Lane, S. V. Sovani Path, Girgaon, Mumbai - 400004',
  addressParts: {
    street: 'Chittapavan Brahman Sangh, Nikadwari Lane, S. V. Sovani Path, Girgaon',
    locality: 'Mumbai',
    region: 'Maharashtra',
    postalCode: '400004',
    country: 'IN',
  },
  hours: [
    { day: 'Monday – Saturday', time: '10:30 AM – 1:30 PM, 4:00 PM – 8:00 PM' },
    { day: 'Sunday', time: '10:00 AM – 1:00 PM' },
  ],
  rating: { value: 4.9, count: 60 },
  social: {
    instagram: 'https://www.instagram.com/shree_vishwamangalya_ayurved/',
    googleBusiness: 'https://share.google/X29UcsJx9bFeHnh5d',
    googleReview: 'https://g.page/r/CYeVWBC5N4_GEAE/review',
    facebook: '',
    youtube: 'https://youtube.com/@shreevishwamangalyaayurved6239',
  },
} as const;

export const defaultWhatsappMessage =
  "Namaste! I'd like to know more about your Ayurvedic treatments and book a consultation.";

/** Build a wa.me deep link with an optional prefilled message. */
export function whatsappLink(message: string = defaultWhatsappMessage): string {
  // Strip any non-digits (BOM/zero-width, spaces, +) so wa.me opens the chat
  // directly instead of the "send to" contact picker.
  const num = String(siteConfig.whatsappNumber).replace(/\D/g, '');
  return `https://wa.me/${num}?text=${encodeURIComponent(message)}`;
}

export function telLink(): string {
  // Keep only digits and a leading + for a valid tel: URI.
  const num = String(siteConfig.phoneNumber).replace(/[^\d+]/g, '');
  return `tel:${num}`;
}

export const mainNav: { label: string; href: string }[] = [
  { label: 'Treatments', href: '/treatments' },
  { label: 'Conditions', href: '/conditions' },
  { label: 'Packages', href: '/packages' },
  { label: 'Doctor', href: '/doctor' },
  { label: 'About', href: '/about' },
  { label: 'Testimonials', href: '/testimonials' },
  { label: 'Gallery', href: '/gallery' },
  { label: 'Blog', href: '/blog' },
  { label: 'Contact', href: '/contact' },
];

export const footerNav: { title: string; links: { label: string; href: string }[] }[] = [
  {
    title: 'Treatments',
    links: [
      { label: 'All Treatments', href: '/treatments' },
      { label: 'Panchakarma in Mumbai', href: '/panchakarma-treatment-mumbai' },
      { label: 'Conditions We Treat', href: '/conditions' },
      { label: 'Wellness Packages', href: '/packages' },
    ],
  },
  {
    title: 'Clinic',
    links: [
      { label: 'Best Clinic in Mumbai', href: '/best-ayurvedic-clinic-mumbai' },
      { label: 'Areas We Serve', href: '/locations' },
      { label: 'About Us', href: '/about' },
      { label: 'Our Doctor', href: '/doctor' },
      { label: 'Testimonials', href: '/testimonials' },
    ],
  },
  {
    title: 'Connect',
    links: [
      { label: 'Book Appointment', href: '/appointment' },
      { label: 'Contact', href: '/contact' },
      { label: 'Gallery', href: '/gallery' },
      { label: 'Blog', href: '/blog' },
    ],
  },
];
