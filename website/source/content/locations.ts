/**
 * Service-area locations for local SEO ("Ayurvedic clinic near me / in <area>").
 * The clinic has ONE physical location in Girgaon; these pages honestly frame
 * each nearby area as "served from our Girgaon clinic" (areaServed), never
 * faking multiple addresses.
 */

export interface ClinicLocation {
  slug: string;
  area: string;
  /** Short label e.g. "Girgaon, Mumbai" */
  label: string;
  title: string;
  description: string;
  intro: string;
  travel: string;
  landmarks: string[];
  /** Is this the clinic's actual physical location? */
  isPrimary?: boolean;
}

export const locations: ClinicLocation[] = [
  {
    slug: 'girgaon',
    area: 'Girgaon',
    label: 'Girgaon, Mumbai',
    title: 'Ayurvedic Clinic in Girgaon, Mumbai — Panchakarma & Authentic Ayurveda',
    description:
      'Authentic Ayurvedic & Panchakarma clinic in the heart of Girgaon, South Mumbai. Expert care for chronic pain, arthritis, PCOS, stress & lifestyle diseases by Dr. Naresh Padwal (BAMS, MD). 4.9★ rated.',
    isPrimary: true,
    intro:
      'Our clinic is located right in the heart of Girgaon, one of South Mumbai\u2019s most historic neighbourhoods. For residents of Girgaon seeking authentic Ayurvedic and Panchakarma treatment, Shree Vishwa Mangalya offers classical therapies delivered with modern care and hygiene \u2014 just minutes from your doorstep.',
    travel:
      'We are situated at Chittapavan Brahman Sangh, Nikadwari Lane, off S. V. Sovani Path in Girgaon \u2014 easily reached on foot or by a short auto ride from anywhere in the locality.',
    landmarks: ['Khotachiwadi', 'Ambewadi', 'S. V. Sovani Path', 'Girgaon Chowpatty'],
  },
  {
    slug: 'charni-road',
    area: 'Charni Road',
    label: 'Charni Road, Mumbai',
    title: 'Ayurvedic Clinic near Charni Road — Panchakarma Treatment in Mumbai',
    description:
      'Looking for an Ayurvedic & Panchakarma clinic near Charni Road? Our Girgaon clinic is a short walk away. Expert treatment for chronic pain, arthritis, stress & more. 4.9★ rated.',
    intro:
      'Just a short walk from Charni Road station, our Girgaon clinic is the closest authentic Ayurvedic and Panchakarma centre for Charni Road residents and commuters. Whether you\u2019re managing chronic pain, stress, or a lifestyle condition, classical Ayurvedic care is right around the corner.',
    travel:
      'From Charni Road railway station, our clinic in Girgaon is a 5\u20137 minute walk towards Khotachiwadi \u2014 convenient for both morning and evening visits.',
    landmarks: ['Charni Road Station', 'Girgaon Chowpatty', 'Opera House', 'Khotachiwadi'],
  },
  {
    slug: 'grant-road',
    area: 'Grant Road',
    label: 'Grant Road, Mumbai',
    title: 'Ayurvedic Clinic near Grant Road — Authentic Panchakarma, Mumbai',
    description:
      'Authentic Ayurvedic & Panchakarma treatment near Grant Road, Mumbai. Visit our Girgaon clinic for chronic pain, arthritis, PCOS, digestive & stress care. Led by Dr. Naresh Padwal.',
    intro:
      'For patients in and around Grant Road, our Girgaon clinic offers a peaceful, authentic alternative to symptomatic care. We treat the root cause through classical Panchakarma, herbal medicine, and personalised lifestyle guidance.',
    travel:
      'Our clinic is a short auto or taxi ride from Grant Road, towards the Girgaon side near S. V. Sovani Path.',
    landmarks: ['Grant Road Station', 'Opera House', 'Girgaon', 'Charni Road'],
  },
  {
    slug: 'marine-lines',
    area: 'Marine Lines',
    label: 'Marine Lines, Mumbai',
    title: 'Ayurvedic Clinic near Marine Lines — Panchakarma & Wellness, Mumbai',
    description:
      'Ayurvedic & Panchakarma clinic serving Marine Lines from nearby Girgaon, South Mumbai. Root-cause treatment for pain, stress, hormonal & digestive health. 4.9★ rated.',
    intro:
      'Marine Lines residents seeking genuine Ayurvedic care will find our Girgaon clinic close by. From rejuvenating Abhyanga and Shirodhara to full Panchakarma detox, we offer the complete classical experience in a calm, clean setting.',
    travel:
      'We are a short ride from Marine Lines, heading inland to Girgaon near Khotachiwadi and S. V. Sovani Path.',
    landmarks: ['Marine Lines Station', 'Girgaon Chowpatty', 'Opera House', 'Charni Road'],
  },
  {
    slug: 'opera-house',
    area: 'Opera House',
    label: 'Opera House, Mumbai',
    title: 'Ayurvedic Clinic near Opera House — Panchakarma Treatment, Mumbai',
    description:
      'Authentic Ayurveda & Panchakarma near Opera House, Mumbai. Our Girgaon clinic treats chronic pain, arthritis, PCOS, stress & more, the root-cause way. Book a consultation.',
    intro:
      'Close to the Opera House area, our Girgaon clinic brings classical Ayurvedic healing within easy reach. Each treatment plan is tailored to your unique constitution (Prakriti) after a detailed consultation with Dr. Naresh Padwal.',
    travel:
      'Our clinic is a brief walk or auto ride from Opera House, towards Girgaon\u2019s Khotachiwadi lanes.',
    landmarks: ['Opera House', 'Charni Road Station', 'Girgaon Chowpatty', 'Khotachiwadi'],
  },
  {
    slug: 'south-mumbai',
    area: 'South Mumbai',
    label: 'South Mumbai',
    title: 'Best Ayurvedic Clinic in South Mumbai — Panchakarma & Authentic Ayurveda',
    description:
      'A trusted Ayurvedic & Panchakarma clinic for South Mumbai, located in Girgaon. Expert, root-cause treatment for chronic pain, arthritis, PCOS, stress & lifestyle diseases. 4.9★ rated.',
    intro:
      'Patients across South Mumbai \u2014 from Colaba and Churchgate to Mumbai Central \u2014 choose our Girgaon clinic for authentic, classical Ayurveda. We combine genuine Panchakarma therapies with compassionate, personalised care and a strong focus on lasting, root-cause healing.',
    travel:
      'Centrally located in Girgaon, our clinic is easily reached from across South Mumbai by train (Charni Road / Grant Road / Marine Lines) or road.',
    landmarks: ['Girgaon', 'Charni Road', 'Grant Road', 'Marine Lines', 'Opera House'],
  },
  {
    slug: 'churchgate',
    area: 'Churchgate',
    label: 'Churchgate, Mumbai',
    title: 'Ayurvedic Clinic near Churchgate — Panchakarma & Ayurveda Treatment',
    description:
      'Authentic Ayurvedic & Panchakarma treatment near Churchgate, Mumbai. Our Girgaon clinic is minutes away. Root-cause healing for chronic pain, stress, arthritis & more. 4.9★ rated.',
    intro:
      'Churchgate professionals and residents seeking genuine Ayurvedic care have our Girgaon clinic just a short commute away. Whether you need Panchakarma detox after stressful workdays, or treatment for chronic pain and lifestyle diseases, classical Ayurveda is within easy reach.',
    travel:
      'From Churchgate station, our Girgaon clinic is 8–10 minutes by taxi/auto heading towards Charni Road and Khotachiwadi.',
    landmarks: ['Churchgate Station', 'Marine Drive', 'Oval Maidan', 'Charni Road'],
  },
  {
    slug: 'colaba',
    area: 'Colaba',
    label: 'Colaba, Mumbai',
    title: 'Ayurvedic Clinic for Colaba Patients — Panchakarma in South Mumbai',
    description:
      'Ayurvedic & Panchakarma treatment for Colaba residents at our Girgaon clinic. Classical Ayurveda for chronic conditions, stress, pain & hormonal health. Dr. Naresh Padwal (BAMS, MD). 4.9★.',
    intro:
      'Colaba residents looking for authentic Ayurvedic treatment beyond spa-level services will find genuine classical care at our Girgaon clinic. We treat the root cause of chronic conditions with real Panchakarma — not the diluted wellness versions common in tourist areas.',
    travel:
      'From Colaba, our Girgaon clinic is a 15–20 minute taxi/auto ride via Marine Drive, or a short train hop from Churchgate to Charni Road.',
    landmarks: ['Colaba Causeway', 'Gateway of India', 'Churchgate', 'Marine Drive'],
  },
  {
    slug: 'dadar',
    area: 'Dadar',
    label: 'Dadar, Mumbai',
    title: 'Ayurvedic Clinic near Dadar — Panchakarma Treatment, Mumbai',
    description:
      'Looking for Ayurvedic treatment near Dadar? Our Girgaon clinic offers authentic Panchakarma by Dr. Naresh Padwal (BAMS, MD). Effective for arthritis, back pain, PCOS & chronic diseases. 4.9★.',
    intro:
      'Dadar residents have excellent connectivity to our Girgaon clinic — just a few stations on Western Railway. If you\u2019ve been searching for authentic Ayurvedic treatment that goes beyond temporary relief, our root-cause approach with genuine Panchakarma delivers lasting results.',
    travel:
      'From Dadar station (Western), take a local train to Charni Road (3 stations, 8 minutes). Our clinic is a 5-minute walk from Charni Road station.',
    landmarks: ['Dadar Station', 'Shivaji Park', 'Charni Road Station', 'Girgaon'],
  },
  {
    slug: 'prabhadevi',
    area: 'Prabhadevi',
    label: 'Prabhadevi, Mumbai',
    title: 'Ayurvedic Clinic near Prabhadevi — Authentic Panchakarma, Mumbai',
    description:
      'Authentic Ayurvedic & Panchakarma clinic serving Prabhadevi from nearby Girgaon. Root-cause treatment for chronic pain, joints, hormonal & digestive health. 4.9★ rated.',
    intro:
      'Prabhadevi residents and the working population of Lower Parel/Prabhadevi seeking genuine Ayurvedic care beyond corporate wellness programs can visit our Girgaon clinic for authentic Panchakarma and classical treatments that address the root cause of chronic health issues.',
    travel:
      'From Prabhadevi, take a Western line local to Charni Road (4 stations, 10 min). Our clinic is a short walk from the station.',
    landmarks: ['Prabhadevi Station', 'Siddhivinayak Temple', 'Lower Parel', 'Charni Road'],
  },
  {
    slug: 'lower-parel',
    area: 'Lower Parel',
    label: 'Lower Parel, Mumbai',
    title: 'Ayurvedic Clinic near Lower Parel — Panchakarma for Corporate Professionals',
    description:
      'Ayurvedic & Panchakarma treatment near Lower Parel, Mumbai. Our Girgaon clinic treats stress, back pain, PCOS & lifestyle diseases common in corporate professionals. 4.9★.',
    intro:
      'Lower Parel\u2019s corporate hub breeds lifestyle diseases — chronic back pain from desk work, stress-related digestive issues, PCOS from sedentary habits. Our Girgaon clinic offers after-work appointment slots for authentic Ayurvedic treatment that addresses these modern conditions with classical wisdom.',
    travel:
      'From Lower Parel station, take a local to Charni Road (5 stations, 12 min), or a 15-minute taxi ride via Elphinstone Road.',
    landmarks: ['Lower Parel Station', 'Phoenix Mills', 'High Street Phoenix', 'Charni Road'],
  },
  {
    slug: 'andheri',
    area: 'Andheri',
    label: 'Andheri, Mumbai',
    title: 'Ayurvedic Clinic for Andheri Patients — Best Panchakarma in Mumbai',
    description:
      'Seeking the best Ayurvedic treatment from Andheri? Our Girgaon clinic offers authentic Panchakarma by MD Ayurveda specialist. Worth the commute for genuine, lasting results. 4.9★.',
    intro:
      'Many Andheri residents travel to our Girgaon clinic because they\u2019ve tried local options without satisfactory results. Our authentic classical Panchakarma and root-cause approach delivers what superficial treatments cannot — lasting relief from chronic conditions. The commute is worth it for genuine expertise.',
    travel:
      'From Andheri station (Western), take a fast local to Charni Road (30–35 min). Our clinic is a 5-min walk. Evening appointments available for working professionals.',
    landmarks: ['Andheri Station', 'Lokhandwala', 'Versova', 'Charni Road Station'],
  },
  {
    slug: 'thane',
    area: 'Thane',
    label: 'Thane, Mumbai',
    title: 'Ayurvedic Clinic for Thane Patients — Authentic Panchakarma, Mumbai',
    description:
      'Patients from Thane choose our Mumbai clinic for authentic Panchakarma & classical Ayurveda. Root-cause healing by Dr. Naresh Padwal (BAMS, MD). Results-focused treatment for chronic conditions.',
    intro:
      'Thane residents seeking authentic Ayurvedic expertise beyond what\u2019s locally available make the journey to our Girgaon clinic for genuine Panchakarma supervised by an MD Ayurveda specialist. For chronic conditions requiring classical intervention, the travel is an investment in lasting health.',
    travel:
      'From Thane station, take a CST-bound train to Charni Road (50–60 min via fast train). Weekend and morning appointments available to suit Thane commuters.',
    landmarks: ['Thane Station', 'Viviana Mall', 'Ghodbunder Road', 'Charni Road Station'],
  },
  {
    slug: 'navi-mumbai',
    area: 'Navi Mumbai',
    label: 'Navi Mumbai',
    title: 'Ayurvedic Clinic for Navi Mumbai Patients — Panchakarma in Mumbai',
    description:
      'Navi Mumbai patients visit our Girgaon clinic for authentic Panchakarma & Ayurveda. MD-supervised treatment for arthritis, PCOS, chronic pain & lifestyle diseases. 4.9★ rated.',
    intro:
      'From Vashi, Nerul, Belapur, and Panvel — patients across Navi Mumbai choose our Girgaon clinic when they need genuine Ayurvedic treatment backed by clinical expertise. Our MD Ayurveda-supervised Panchakarma delivers measurable results for chronic conditions.',
    travel:
      'From Vashi/Nerul, take a Trans-Harbour line to CST, then local to Charni Road (total 60–75 min). Or drive via Eastern Freeway (45 min). Weekend slots recommended.',
    landmarks: ['Vashi', 'Nerul', 'Belapur', 'Panvel', 'Charni Road Station'],
  },
  {
    slug: 'pune',
    area: 'Pune',
    label: 'Pune, Maharashtra',
    title: 'Ayurvedic Clinic for Pune Patients — Best Panchakarma in Mumbai',
    description:
      'Pune patients travel to our Mumbai clinic for authentic Panchakarma & classical Ayurveda. MD-supervised, 4.9★ rated. Genuine root-cause treatment for chronic diseases. Worth the journey.',
    intro:
      'Pune residents with chronic conditions that haven\u2019t responded to local treatment travel to our Mumbai clinic for Dr. Padwal\u2019s classical Panchakarma approach. We design concentrated treatment schedules (5–7 day courses) optimised for patients visiting from Pune, minimising travel while maximising therapeutic benefit.',
    travel:
      'Pune to Mumbai: 3–4 hours by Shatabdi Express / Deccan Queen to CST, then local to Charni Road (10 min). Or 2.5 hours by expressway. We offer intensive schedules for outstation patients.',
    landmarks: ['Pune Station', 'Mumbai-Pune Expressway', 'CST Mumbai', 'Charni Road'],
  },
  {
    slug: 'mumbai-central',
    area: 'Mumbai Central',
    label: 'Mumbai Central',
    title: 'Ayurvedic Clinic near Mumbai Central — Panchakarma & Ayurveda',
    description:
      'Ayurvedic & Panchakarma clinic near Mumbai Central. Our Girgaon centre is a 10-minute walk away. Expert treatment for pain, arthritis, stress, PCOS & digestive disorders. 4.9★.',
    intro:
      'Mumbai Central residents and visitors arriving at the terminus have our Girgaon clinic practically next door. A quick auto ride or 10-minute walk brings you to authentic Panchakarma and classical Ayurvedic care by Dr. Naresh Padwal.',
    travel:
      'From Mumbai Central station/terminus, our Girgaon clinic is a 10-minute walk or short auto ride towards Charni Road area.',
    landmarks: ['Mumbai Central Station', 'Grant Road', 'Charni Road', 'Girgaon'],
  },
];

export function getLocationBySlug(slug: string): ClinicLocation | undefined {
  return locations.find((l) => l.slug === slug);
}

export const locationSlugs = locations.map((l) => l.slug);
