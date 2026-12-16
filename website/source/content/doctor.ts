import type { Doctor } from '@/types';

export const doctor: Doctor = {
  id: 'lead-doctor',
  name: 'Dr. Naresh Padwal',
  qualifications: 'BAMS, MD (Ayurveda) — Ayurvedic Consultant & Panchakarma Specialist',
  bio: 'Dr. Naresh Padwal is an experienced Ayurvedic physician practising in Girgaon, Mumbai since 2016. He blends classical Ayurvedic wisdom with a compassionate, patient-first approach — crafting every treatment plan around your unique constitution (prakriti) and current imbalances to address the root cause, not just the symptoms. The clinic is trusted by patients across Mumbai, with a 4.9-star Google rating.',
  specializations: [
    'Panchakarma & Detoxification',
    'Chronic Pain & Joint Disorders',
    'Stress, Anxiety & Sleep',
    "Women's Health & Hormonal Balance",
    'Immunity & Lifestyle Disorders',
    'Family Ayurvedic Care',
  ],
  experience_years: 10,
  photo: '/images/dr-naresh-padwal.png',
};
