import type { GalleryImage } from '@/types';

const img = ['/images/placeholder.svg', '/images/placeholder-2.svg', '/images/placeholder-3.svg'];

export const galleryCategories = ['All', 'Clinic', 'Therapies', 'Herbs', 'Facility'] as const;

export const gallery: GalleryImage[] = Array.from({ length: 12 }).map((_, i) => ({
  id: `g${i + 1}`,
  title: [
    'Reception & Waiting Area',
    'Therapy Room',
    'Abhyanga Session',
    'Herbal Pharmacy',
    'Shirodhara Setup',
    'Consultation Room',
    'Steam Therapy Unit',
    'Medicinal Herbs',
    'Panchakarma Suite',
    'Relaxation Lounge',
    'Oil Preparation',
    'Clinic Exterior',
  ][i],
  image: img[i % img.length],
  category: ['Clinic', 'Therapies', 'Therapies', 'Herbs', 'Therapies', 'Clinic', 'Facility', 'Herbs', 'Therapies', 'Facility', 'Herbs', 'Clinic'][i],
}));
