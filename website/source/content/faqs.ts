/** FAQ data for condition and treatment pages — drives FAQPage rich results + AI citations. */

export const conditionFaqs: Record<string, { question: string; answer: string }[]> = {
  'chronic-pain': [
    {
      question: 'Can Ayurveda cure chronic pain permanently?',
      answer:
        'Ayurveda focuses on treating the root cause of chronic pain — such as Vata imbalance, toxin accumulation, or tissue degeneration — rather than just masking symptoms. With consistent Panchakarma therapy, diet correction, and lifestyle changes, many patients experience long-term or permanent relief.',
    },
    {
      question: 'Which Panchakarma treatments are best for chronic pain?',
      answer:
        'Abhyanga (medicated oil massage), Pizhichil (oil pouring therapy), Kati Basti (lower back oil pooling), and Agni Karma (thermal cauterization) are the most effective Panchakarma therapies for chronic pain. The specific combination depends on the location and nature of your pain.',
    },
    {
      question: 'How long does Ayurvedic treatment take for chronic pain relief?',
      answer:
        'Most patients notice improvement within 7–14 days of starting Panchakarma. A full treatment course typically spans 21–30 days. Chronic conditions that have lasted years may need 2–3 courses over 6 months for lasting results.',
    },
  ],
  arthritis: [
    {
      question: 'Is Ayurvedic treatment effective for arthritis?',
      answer:
        'Yes. Ayurveda treats arthritis by clearing ama (toxins) from joints, reducing inflammation through herbal medicines, and strengthening joint tissue with therapies like Janu Basti (knee oil pooling) and Pinda Sweda (bolus fomentation). Clinical studies show significant improvement in joint mobility and pain reduction.',
    },
    {
      question: 'Which Ayurvedic therapy is best for knee arthritis?',
      answer:
        'Janu Basti — where warm medicated oil is pooled over the knee joint using a dough dam — is considered the gold standard Ayurvedic therapy for knee arthritis. It nourishes the cartilage, reduces inflammation, and improves mobility. Combined with Pinda Sweda and internal medicines, results are significant.',
    },
    {
      question: 'Can Ayurveda treat rheumatoid arthritis?',
      answer:
        'Ayurveda classifies rheumatoid arthritis as Ama Vata and treats it through detoxification (Panchakarma), anti-inflammatory herbs like Guggulu and Shallaki, and therapies like Valuka Pottali Sweda (sand bolus fomentation). The approach addresses autoimmune triggers and reduces joint destruction.',
    },
  ],
  'back-pain': [
    {
      question: 'What is the best Ayurvedic treatment for lower back pain?',
      answer:
        'Kati Basti — warm medicated oil pooled over the lumbar region using a dough dam — is the most effective Ayurvedic treatment for lower back pain. It penetrates deep tissues, nourishes spinal discs, and relieves muscle spasm. Combined with Basti (medicated enema) to balance Vata dosha, it provides lasting relief.',
    },
    {
      question: 'Can Ayurveda cure sciatica?',
      answer:
        'Ayurveda offers effective treatment for sciatica (Gridhrasi) through Kati Basti, Basti therapy, Agni Karma, and specific herbs like Dashamoola and Guggulu. Treatment focuses on reducing nerve inflammation, correcting disc compression, and strengthening the spine. Most patients see 70–80% improvement within one Panchakarma course.',
    },
    {
      question: 'How many sessions of Kati Basti are needed for back pain?',
      answer:
        'A typical Kati Basti course is 7–14 consecutive sessions. Acute back pain may respond in 5–7 sessions, while chronic disc problems and sciatica usually need the full 14-session course. Each session lasts about 30–40 minutes.',
    },
  ],
  'stress-anxiety': [
    {
      question: 'Which Ayurvedic treatment is best for stress and anxiety?',
      answer:
        'Shirodhara — a continuous stream of warm medicated oil poured onto the forehead — is the most effective Ayurvedic therapy for stress and anxiety. It calms the nervous system, balances cortisol, and induces deep relaxation. Combined with Abhyanga and herbal formulations like Brahmi and Ashwagandha, it provides comprehensive stress relief.',
    },
    {
      question: 'Can Ayurveda help with insomnia and sleep problems?',
      answer:
        'Yes. Ayurveda treats insomnia by balancing Vata dosha (which governs the nervous system) through Shirodhara, Padabhyanga (foot massage targeting calming marma points), and herbs like Jatamansi and Tagara. Most patients report improved sleep quality within the first week of treatment.',
    },
    {
      question: 'How long does Shirodhara treatment take?',
      answer:
        'Each Shirodhara session lasts 45–60 minutes including the oil stream (30–40 minutes) plus a rest period. A therapeutic course for stress and anxiety is typically 7 sessions over 7 consecutive days. Many patients feel calmer after just the first session.',
    },
  ],
  'pcos-hormonal': [
    {
      question: 'Can Ayurveda treat PCOS effectively?',
      answer:
        'Ayurveda treats PCOS by addressing the root causes — Kapha-Vata imbalance, sluggish metabolism, and toxin accumulation in reproductive tissues. Through Panchakarma detox, Uttar Basti (direct uterine therapy), dietary correction, and herbs like Shatavari and Ashoka, many women see regulated cycles and improved fertility within 3–6 months.',
    },
    {
      question: 'What is Uttar Basti and how does it help PCOS?',
      answer:
        'Uttar Basti is a specialised gynaecological Panchakarma procedure where medicated oils or decoctions are administered directly into the uterus. For PCOS, it helps clear blockages in reproductive channels, nourishes the ovaries, and regulates hormone production. It is performed after preparatory therapies under doctor supervision.',
    },
    {
      question: 'How long does Ayurvedic PCOS treatment take?',
      answer:
        'Initial improvement in symptoms (regular periods, reduced acne) typically appears in 2–3 months. Complete management of PCOS including weight normalisation and hormonal balance usually takes 6–9 months of consistent treatment including periodic Panchakarma courses, daily herbs, and dietary changes.',
    },
  ],
  'digestive-disorders': [
    {
      question: 'How does Ayurveda treat digestive problems?',
      answer:
        'Ayurveda treats digestive disorders by strengthening Agni (digestive fire). This involves Panchakarma therapies like Virechan (therapeutic purgation) to clear accumulated toxins, Basti for colon health, specific herbs like Trikatu and Hingvashtak, and personalised dietary guidelines based on your Prakriti (constitution).',
    },
    {
      question: 'Can Ayurveda cure IBS permanently?',
      answer:
        'Ayurveda has shown excellent results with IBS by addressing gut-brain axis imbalance through Basti therapy, stress management via Shirodhara, and rebuilding healthy gut flora with probiotic herbs. Many patients achieve long-term remission within 3–4 months of integrated Ayurvedic treatment.',
    },
    {
      question: 'What should I eat during Ayurvedic digestive treatment?',
      answer:
        'During treatment, patients follow a Pathya (therapeutic diet) — warm, easily digestible foods like khichdi, soups, steamed vegetables, and buttermilk. Cold food, raw salads, fried items, and heavy proteins are avoided. Your doctor will customise the diet based on your dosha type and specific condition.',
    },
  ],
  'skin-disorders': [
    {
      question: 'Can Ayurveda treat eczema and psoriasis?',
      answer:
        'Yes. Ayurveda treats chronic skin conditions through blood purification (Raktamokshana), Virechan (purgation to clear Pitta toxins), and targeted herbs like Manjishtha, Neem, and Khadira. Treatment addresses the internal imbalance rather than just suppressing external symptoms, leading to longer-lasting clear skin.',
    },
    {
      question: 'How long does Ayurvedic skin treatment take?',
      answer:
        'Mild skin conditions may clear in 4–6 weeks. Chronic conditions like psoriasis and severe eczema typically need 3–6 months of combined internal medicines, Panchakarma courses, and dietary discipline. The treatment timeline depends on the severity and chronicity of the condition.',
    },
    {
      question: 'Is Panchakarma good for acne?',
      answer:
        'Panchakarma is very effective for recurring acne, especially Virechan (purgation) and Raktamokshana (blood purification) which clear excess Pitta and blood toxins — the root causes of inflammatory acne in Ayurveda. Combined with herbal face therapies and dietary changes, most patients see clear skin within 2–3 months.',
    },
  ],
  migraine: [
    {
      question: 'What is the Ayurvedic treatment for migraine?',
      answer:
        'The primary Ayurvedic treatment for migraine is Shirodhara (continuous oil stream on forehead) combined with Nasya (nasal medication) and Manya Basti (neck oil pooling). These therapies calm the nervous system, improve blood flow to the head, and release accumulated tension. Internal herbs like Pathyadi Kwath and Shirashuladi Vajra Rasa are also prescribed.',
    },
    {
      question: 'How effective is Shirodhara for migraine prevention?',
      answer:
        'Clinical observations show that a 7-day Shirodhara course reduces migraine frequency by 60–80% in most patients. It works by regulating serotonin and cortisol levels, reducing vascular spasm, and calming hyperactive nerve pathways. Regular quarterly sessions help prevent recurrence.',
    },
    {
      question: 'Can Nasya treatment prevent sinus headaches?',
      answer:
        'Yes. Nasya — administration of medicated oils or herbal drops through the nose — is the primary Ayurvedic therapy for sinus-related headaches. It clears nasal passages, reduces mucosal inflammation, and prevents sinus congestion that triggers headaches. Daily Pratimarsha Nasya (2 drops of Anu Taila) is recommended for prevention.',
    },
  ],
};

/** General panchakarma FAQs for the treatments index page. */
export const panchkarmaFaqs: { question: string; answer: string }[] = [
  {
    question: 'What is Panchakarma?',
    answer:
      'Panchakarma is Ayurveda\'s five-fold detoxification and rejuvenation therapy system. The five procedures — Vaman (emesis), Virechan (purgation), Basti (enema), Nasya (nasal therapy), and Raktamokshana (blood purification) — systematically remove accumulated toxins from the body and restore doshic balance.',
  },
  {
    question: 'How much does Panchakarma treatment cost in Mumbai?',
    answer:
      'Panchakarma treatment cost in Mumbai varies based on the therapies prescribed and duration. At our Girgaon clinic, individual therapy sessions start from ₹800–₹2,500. A full 7-day Panchakarma course typically ranges ₹8,000–₹25,000 depending on the combination of treatments. We provide a detailed cost estimate after the initial consultation based on your specific health needs.',
  },
  {
    question: 'How long does a Panchakarma course take?',
    answer:
      'A standard Panchakarma course takes 7–21 days depending on the condition being treated. It includes 3 phases: Poorvakarma (preparation with Snehan and Swedana, 3–7 days), Pradhanakarma (main procedures, 1–7 days), and Paschatkarma (post-therapy diet and lifestyle, 7–14 days).',
  },
  {
    question: 'Is Panchakarma treatment painful?',
    answer:
      'Most Panchakarma therapies are deeply relaxing and not painful. Treatments like Abhyanga (oil massage), Shirodhara (oil stream), and Basti are soothing. Some procedures like Vaman (therapeutic vomiting) may cause temporary discomfort but are performed under careful medical supervision to ensure comfort and safety.',
  },
  {
    question: 'Who should not undergo Panchakarma?',
    answer:
      'Panchakarma is not recommended during pregnancy, for children under 12, those with very low body weight, people with active fever or infection, and patients with certain heart conditions. Your Ayurvedic doctor will assess your fitness for Panchakarma during the initial consultation.',
  },
];


/** Pricing/packages page FAQs */
export const pricingFaqs = [
  {
    question: 'How much does Panchakarma treatment cost in Mumbai?',
    answer:
      'At Shree VishwaMangalya Clinic in Girgaon, individual Panchakarma therapy sessions range from ₹800 to ₹2,500. A complete 7-day Panchakarma course typically costs ₹8,000–₹25,000 depending on the combination of therapies prescribed. Your exact cost is determined after the initial consultation based on your specific health condition.',
  },
  {
    question: 'What is the cost of Abhyanga massage in Mumbai?',
    answer:
      'A single Abhyanga (full-body medicated oil massage) session at our clinic costs approximately ₹800–₹1,500 depending on duration and the type of medicated oil used. A 7-session Abhyanga course offers better value and deeper therapeutic benefits.',
  },
  {
    question: 'Is there a consultation fee?',
    answer:
      'Yes, the initial consultation with Dr. Naresh Padwal includes a detailed Prakriti (constitution) assessment, diagnosis, and personalised treatment plan. The consultation fee is separate from therapy costs. Please call +91 97024 02183 for current consultation charges.',
  },
  {
    question: 'Do you offer package discounts for multi-day treatments?',
    answer:
      "Yes. Our wellness packages (7–14 day programmes) offer better value than individual sessions. The Detox & Rejuvenation, Stress Relief, Joint Care, and Women's Wellness packages include multiple therapies, daily consultation, diet plans, and follow-up guidance at a bundled rate.",
  },
  {
    question: 'Does insurance cover Ayurvedic Panchakarma treatment?',
    answer:
      'Some health insurance policies in India cover AYUSH (Ayurveda, Yoga, Unani, Siddha, Homeopathy) treatments. Check with your insurer if your policy includes Ayurvedic hospital/clinic coverage. We provide itemised bills and treatment records for claim purposes.',
  },
  {
    question: 'What is the Panchakarma treatment price list at your clinic?',
    answer:
      'Our indicative price ranges: Abhyanga ₹800–₹1,500, Shirodhara ₹1,200–₹2,000, Basti ₹1,000–₹2,000, Kati/Janu Basti ₹1,000–₹1,800, Nasya ₹600–₹1,000, Swedana ₹500–₹800, Vaman/Virechan ₹2,000–₹3,500. Final pricing depends on your treatment plan after consultation. Contact us for a personalised estimate.',
  },
];
