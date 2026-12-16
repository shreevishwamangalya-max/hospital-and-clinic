/** Notice/Update displayed as a site-wide banner */
export interface Notice {
  id: string;
  text: string;
  active: boolean;
  created_at: string;
}


/** Domain types for the clinic data model. No pricing fields anywhere. */

export type ServiceCategory =
  | 'panchakarma'
  | 'massage-therapy'
  | 'detox'
  | 'rejuvenation'
  | 'specialty';

export interface Service {
  id: string;
  service_name: string;
  slug: string;
  short_desc: string;
  description: string;
  benefits: string[];
  duration: string;
  category: ServiceCategory;
  image: string;
  order: number;
  seo_title?: string;
  seo_description?: string;
  /** slugs of related conditions */
  related_conditions?: string[];
}

export interface Condition {
  id: string;
  name: string;
  slug: string;
  description: string;
  symptoms: string[];
  /** slugs of recommended services */
  recommended_services: string[];
  image: string;
  seo_title?: string;
  seo_description?: string;
  /** Extended rich content for SEO/GEO (800+ words) */
  ayurvedic_perspective?: string;
  causes?: string[];
  how_ayurveda_treats?: string;
  expected_outcomes?: string;
  doctors_note?: string;
}

export interface WellnessPackage {
  id: string;
  name: string;
  slug: string;
  description: string;
  includes: string[];
  duration: string;
  image: string;
  highlight?: boolean;
}

export interface Testimonial {
  id: string;
  patient_name: string;
  review: string;
  rating: number;
  image?: string;
  condition_treated?: string;
  approved: boolean;
}

export interface BlogPost {
  id: string;
  title: string;
  slug: string;
  content: string;
  excerpt: string;
  featured_image: string;
  author: string;
  tags: string[];
  published: boolean;
  created_at: string;
}

export interface Doctor {
  id: string;
  name: string;
  qualifications: string;
  bio: string;
  specializations: string[];
  experience_years: number;
  photo: string;
}

export interface GalleryImage {
  id: string;
  title: string;
  image: string;
  category: string;
}

/** Lead records (write-only from public site). */
export interface AppointmentInput {
  patient_name: string;
  phone: string;
  email?: string;
  service: string;
  preferred_date: string;
  preferred_time?: string;
  message?: string;
}

export interface InquiryInput {
  name: string;
  phone: string;
  email?: string;
  inquiry_type: string;
  message: string;
}
