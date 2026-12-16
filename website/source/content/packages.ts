import type { WellnessPackage } from '@/types';

export const packages: WellnessPackage[] = [
  {
    id: 'detox-rejuvenation',
    name: 'Detox & Rejuvenation Retreat',
    slug: 'detox-rejuvenation',
    description:
      'A comprehensive multi-day Panchakarma programme to cleanse accumulated toxins and restore vitality from within. Personalised to your constitution after consultation.',
    includes: [
      'Doctor consultation & dosha assessment',
      'Daily Abhyanga & Swedana',
      'Guided Panchakarma procedures',
      'Personalised diet plan',
      'Yoga & meditation guidance',
    ],
    duration: '7–14 days',
    image: '/images/placeholder.svg',
    highlight: true,
  },
  {
    id: 'stress-relief',
    name: 'Stress Relief & Mind Calm',
    slug: 'stress-relief',
    description:
      'A soothing programme designed to quiet an overactive mind, improve sleep and restore emotional balance through deeply relaxing therapies.',
    includes: [
      'Shirodhara sessions',
      'Abhyanga full-body massage',
      'Guided breathing & meditation',
      'Herbal support & lifestyle guidance',
    ],
    duration: '5–7 days',
    image: '/images/placeholder-2.svg',
  },
  {
    id: 'joint-care',
    name: 'Joint & Spine Care',
    slug: 'joint-care',
    description:
      'A targeted programme for chronic joint, back and spine concerns combining classical Panchakarma with localised oil therapies.',
    includes: [
      'Kati Basti / Janu Basti',
      'Basti therapy as indicated',
      'Therapeutic Abhyanga & Swedana',
      'Therapeutic yoga guidance',
    ],
    duration: '7–10 days',
    image: '/images/placeholder-3.svg',
  },
  {
    id: 'womens-wellness',
    name: "Women's Wellness & Hormonal Balance",
    slug: 'womens-wellness',
    description:
      'A holistic programme supporting hormonal balance, menstrual health and metabolic wellbeing for women, including PCOS support.',
    includes: [
      'Doctor consultation',
      'Cleansing therapies as indicated',
      'Udvartana & nourishing treatments',
      'Diet & lifestyle plan',
    ],
    duration: '7–14 days',
    image: '/images/placeholder.svg',
  },
];
