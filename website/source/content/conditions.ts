import type { Condition } from '@/types';

const img = ['/images/placeholder.svg', '/images/placeholder-2.svg', '/images/placeholder-3.svg'];
const pick = (i: number) => img[i % img.length];

export const conditions: Condition[] = [
  {
    id: 'chronic-pain',
    name: 'Chronic Pain',
    slug: 'chronic-pain',
    description:
      'Persistent pain that lasts for weeks or months can stem from imbalanced Vata, accumulated toxins, or degenerative changes. Ayurveda addresses the root cause through detoxification, nourishing oil therapies and lifestyle correction rather than masking symptoms.',
    symptoms: [
      'Ongoing muscle or joint pain',
      'Stiffness and reduced mobility',
      'Fatigue and disturbed sleep',
      'Pain that worsens in cold weather',
    ],
    recommended_services: ['abhyanga', 'pizhichil', 'kati-basti', 'agni-karma'],
    image: pick(0),
    ayurvedic_perspective:
      'In Ayurveda, chronic pain is primarily a Vata disorder (Vataja Shoola). When Vata dosha becomes aggravated due to lifestyle factors, improper diet, emotional stress, or ageing, it dries out the tissues, reduces lubrication in joints, and creates obstruction in the body\'s subtle channels (Srotas). This leads to persistent, migrating, or deep-seated pain that conventional painkillers can only temporarily suppress. The accumulation of Ama (metabolic toxins) in the tissues further compounds the problem — blocking nutrient flow and creating localised inflammation. Ayurveda treats chronic pain by simultaneously pacifying Vata through oleation (Snehana), removing Ama through Panchakarma detoxification, and rebuilding tissue strength through Rasayana (rejuvenation) therapy.',
    causes: [
      'Vata dosha aggravation due to irregular lifestyle, cold exposure, or excessive physical strain',
      'Ama (toxin) accumulation in muscles, joints, and connective tissue from poor digestion',
      'Degenerative changes in bones, cartilage, or spinal discs (Dhatu Kshaya)',
      'Emotional stress causing muscular tension and nervous system hypersensitivity',
      'Post-surgical adhesions or injury-related tissue damage with incomplete healing',
      'Sedentary lifestyle reducing circulation and increasing tissue stiffness',
    ],
    how_ayurveda_treats:
      'Treatment begins with Snehan (internal and external oleation using medicated oils like Mahanarayan Taila and Dhanwantaram Taila) to soften tissues and loosen deep-seated toxins. Swedana (herbal steam therapy) then opens the channels and mobilises Ama towards the digestive tract. Basti (medicated enema) — considered the king of Vata treatments — directly addresses the root dosha. Localised therapies like Pizhichil (warm oil pouring) and Pinda Sweda (herbal bolus fomentation) provide targeted relief. Internal medicines including Guggulu preparations, Dashamoola, and Ashwagandha rebuild tissue strength and reduce inflammation naturally.',
    expected_outcomes:
      'Most patients report 40-60% pain reduction within the first 7 days of Panchakarma. A full 14-21 day course typically achieves 70-90% improvement in pain levels, mobility, and sleep quality. Long-term management through seasonal Panchakarma courses (2-3 times yearly), daily self-massage (Abhyanga), and dietary corrections maintains results and prevents recurrence.',
    doctors_note:
      'Chronic pain that has persisted for months or years requires patience — Ayurveda works by rebuilding tissue health, not just blocking pain signals. I recommend a minimum 14-day intensive course followed by monthly maintenance visits. The results are deeper and more lasting than pain medication because we address why the pain exists, not just that it exists. — Dr. Naresh Padwal',
  },
  {
    id: 'arthritis',
    name: 'Arthritis & Joint Disorders',
    slug: 'arthritis',
    description:
      'Arthritis involves inflammation and degeneration of the joints. Ayurvedic care focuses on clearing ama (toxins), reducing inflammation and strengthening the joints through targeted Panchakarma and localised therapies.',
    symptoms: [
      'Joint pain and swelling',
      'Morning stiffness lasting 30+ minutes',
      'Reduced range of motion',
      'Cracking or grinding in joints',
    ],
    recommended_services: ['janu-basti', 'pinda-sweda', 'valuka-pottali-sweda', 'basti'],
    image: pick(1),
    ayurvedic_perspective:
      'Ayurveda classifies joint disorders into two main categories: Ama Vata (similar to Rheumatoid Arthritis) where toxins accumulate in joints causing inflammatory swelling, and Sandhigata Vata (similar to Osteoarthritis) where Vata dosha depletes the lubricating fluid and cartilage in joints. Both conditions arise from impaired digestion (Mandagni) producing Ama, which then localises in joint spaces. The treatment approach differs significantly — Ama Vata requires initial detoxification and anti-inflammatory therapy, while Sandhigata Vata needs deep nourishment and oleation from the start. This precise differential diagnosis is why Ayurvedic treatment for arthritis is more effective than a one-size-fits-all approach.',
    causes: [
      'Ama (toxin) deposition in synovial joints from weak digestive fire (Mandagni)',
      'Vata dosha aggravation causing dryness and depletion of Shleshaka Kapha (joint lubricant)',
      'Autoimmune factors triggered by chronic gut inflammation (Ama Vata pathway)',
      'Age-related wear and cartilage degeneration (Dhatu Kshaya)',
      'Cold, damp climate exposure aggravating both Vata and Kapha in joints',
      'Genetic predisposition combined with dietary triggers (incompatible foods)',
    ],
    how_ayurveda_treats:
      'For Ama Vata (inflammatory arthritis): treatment starts with Langhana (therapeutic fasting) and Deepana (digestive fire kindling) to reduce Ama. Once Ama is reduced, Virechan (purgation) clears Pitta-related inflammation. Valuka Pottali Sweda (hot sand bolus fomentation) provides dry heat that reduces swelling without aggravating Ama. For Sandhigata Vata (degenerative arthritis): Janu Basti (warm medicated oil pooled over knees using a dough dam) deeply nourishes cartilage. Pinda Sweda with Shashtika Shali (medicated rice bolus) provides simultaneous warmth and nutrition. Basti therapy (medicated enema with Dashamoola and sesame oil) addresses the root Vata imbalance systemically.',
    expected_outcomes:
      'Inflammatory markers and joint swelling typically reduce within 10-14 days. Morning stiffness decreases from 30+ minutes to under 10 minutes within the first week. Joint mobility improves progressively over 3-4 weeks. With consistent treatment and lifestyle changes, many patients reduce or eliminate dependency on NSAIDs within 2-3 months.',
    doctors_note:
      'Arthritis patients often come to us after years of painkiller use with damaged gut health. We first repair digestion, then address the joints. The combination of Janu Basti for direct joint nourishment and Basti for systemic Vata control gives results that no single therapy can achieve alone. — Dr. Naresh Padwal',
  },
  {
    id: 'back-pain',
    name: 'Back Pain & Sciatica',
    slug: 'back-pain',
    description:
      'Lower-back pain and sciatica often arise from Vata aggravation, poor posture or disc issues. Specialised therapies like Kati Basti and Basti nourish the spine and relieve nerve compression naturally.',
    symptoms: [
      'Persistent lower-back pain',
      'Pain radiating down the leg (sciatica)',
      'Stiffness on bending or twisting',
      'Numbness or tingling in legs',
    ],
    recommended_services: ['kati-basti', 'prushta-basti', 'basti', 'agni-karma'],
    image: pick(2),
    ayurvedic_perspective:
      'Back pain is called Kati Shoola in Ayurveda, while sciatica is known as Gridhrasi (literally "vulture\'s gait" — describing the characteristic limping). Both are primarily Vata disorders affecting the Asthi (bone) and Majja (marrow/nerve) Dhatus. The lumbar spine is the seat of Apana Vata — the downward-moving energy governing the lower body. When Apana Vata is disturbed (by prolonged sitting, heavy lifting, cold exposure, or constipation), it creates spasm, disc dehydration, and nerve compression. Ayurveda\'s approach is unique: rather than just treating the symptom, we restore the natural hydration and nutrition to spinal discs, release muscular spasm through targeted oleation, and correct the underlying Vata imbalance that caused the problem.',
    causes: [
      'Apana Vata disturbance from prolonged sitting, driving, or sedentary work',
      'Disc dehydration and herniation (L4-L5, L5-S1 most common)',
      'Muscular spasm from cold exposure, sudden lifting, or poor posture',
      'Spinal canal narrowing (stenosis) compressing nerve roots',
      'Sacroiliac joint dysfunction from Vata-aggravating lifestyle',
      'Chronic constipation increasing intra-abdominal pressure on lumbar spine',
    ],
    how_ayurveda_treats:
      'Kati Basti is the cornerstone therapy — a ring of warm black gram dough is placed over the lumbar region and filled with medicated oil (Ksheerabala Taila or Mahanarayan Taila) heated to body temperature. The oil penetrates deeply for 30-40 minutes, nourishing dehydrated discs, relaxing paraspinal muscles, and reducing nerve inflammation. Prushta Basti extends this along the entire spine. Agni Karma (thermal micro-cauterization at specific Marma points) provides immediate pain relief for acute sciatica by stimulating nerve regeneration. Basti therapy (Anuvasana with Dhanwantaram Taila + Niruha with Dashamoola Kwath) addresses the systemic Vata imbalance. Specific Yoga postures are prescribed for long-term spinal health.',
    expected_outcomes:
      'Acute back pain responds rapidly — 60-70% relief within 5-7 Kati Basti sessions. Sciatica (Gridhrasi) typically requires 14 sessions for significant improvement. Disc bulge cases show measurable reduction in MRI findings after 21 days of intensive treatment in many patients. Post-treatment, daily self-care practices (Kati Snana, specific stretches, ergonomic corrections) prevent recurrence in 80%+ of cases.',
    doctors_note:
      'I see patients daily who have been told they need spine surgery. In my experience, 70-80% of disc-related back pain cases respond well to Kati Basti + Basti combination over 14-21 days. I always recommend trying a conservative Ayurvedic approach for at least 3 weeks before considering surgical options. — Dr. Naresh Padwal',
  },
  {
    id: 'stress-anxiety',
    name: 'Stress & Anxiety',
    slug: 'stress-anxiety',
    description:
      'Modern lifestyles overstimulate the nervous system. Ayurvedic therapies calm the mind, balance Vata and Pitta, and restore emotional equilibrium through deeply soothing treatments and herbal support.',
    symptoms: [
      'Persistent worry or restlessness',
      'Disturbed sleep or insomnia',
      'Fatigue and irritability',
      'Difficulty concentrating',
    ],
    recommended_services: ['shirodhara', 'abhyanga', 'hridaya-basti', 'padabhyanga'],
    image: pick(0),
    ayurvedic_perspective:
      'In Ayurveda, stress and anxiety are primarily Vata-Pitta disorders affecting Manas (mind) and Prana Vayu (the life force governing mental activity). Excessive mental stimulation, irregular routines, and emotional suppression disturb Prana Vayu, causing racing thoughts, fear, and inability to relax. When Pitta is also involved, irritability, anger, and burnout manifest. The Ayurvedic approach recognises that mind and body are inseparable — physical therapies like Shirodhara directly calm the nervous system more effectively than talk therapy alone for many patients. The treatment restores Ojas (vital essence) which acts as the body\'s natural buffer against stress, and strengthens Sattva (mental clarity and peace).',
    causes: [
      'Prana Vata aggravation from excessive screen time, information overload, and irregular schedules',
      'Sadhaka Pitta imbalance creating emotional reactivity and burnout',
      'Depletion of Ojas (vital essence) from overwork, poor sleep, and nutritional deficiency',
      'Suppressed emotions (Dharaneeya Vega) creating mental Ama',
      'Lack of daily routine (Dinacharya) disrupting circadian rhythm',
      'Excessive caffeine, processed food, and stimulant use aggravating both Vata and Pitta',
    ],
    how_ayurveda_treats:
      'Shirodhara (continuous warm oil stream on the forehead for 30-45 minutes) is the gold standard — it activates the parasympathetic nervous system, reduces cortisol by up to 30%, and induces a meditative state. The oil\'s warmth and rhythmic flow directly pacify Prana Vayu. Abhyanga (full-body warm oil massage) grounds scattered Vata energy and promotes deep relaxation. Hridaya Basti (warm oil pooled over the heart region) specifically calms Sadhaka Pitta and emotional turbulence. Padabhyanga (foot massage on calming Marma points) activates the body\'s relaxation pathways. Internal herbs like Brahmi, Ashwagandha, Jatamansi, and Shankhapushpi rebuild Ojas and strengthen the nervous system.',
    expected_outcomes:
      'Patients typically report improved sleep quality from the first Shirodhara session. After 7 consecutive days, anxiety levels reduce by 50-60% in most patients. A 14-day programme addresses deeper patterns — irritability, emotional reactivity, and chronic insomnia. Long-term management includes daily Nasya (nasal oil drops), evening Abhyanga self-massage, and adaptogenic herbs for 3-6 months.',
    doctors_note:
      'Stress is not "just mental" — it manifests physically as muscle tension, digestive issues, and immune suppression. I treat it as seriously as any physical condition. The combination of Shirodhara + Ashwagandha + lifestyle restructuring gives results comparable to anxiolytic medications, without dependency or side effects. — Dr. Naresh Padwal',
  },
  {
    id: 'pcos-hormonal',
    name: 'PCOS & Hormonal Balance',
    slug: 'pcos-hormonal',
    description:
      'PCOS is a hormonal and metabolic imbalance. Ayurveda supports hormonal harmony through detoxification, metabolism-boosting therapies, diet and lifestyle guidance tailored to the individual.',
    symptoms: [
      'Irregular menstrual cycles',
      'Weight gain, especially around the abdomen',
      'Acne, facial hair growth, or hair thinning',
      'Fatigue and mood swings',
    ],
    recommended_services: ['uttar-basti', 'yoni-dhawan', 'basti', 'swedana'],
    image: pick(1),
    ayurvedic_perspective:
      'Ayurveda views PCOS as a Kapha-Vata disorder with Pitta involvement in the Artava Vaha Srotas (reproductive channels). Excess Kapha creates cyst formation and sluggish metabolism, while disturbed Vata disrupts the normal cyclical hormone release. The condition stems from impaired Rasa and Rakta Dhatu (plasma and blood tissue) metabolism, leading to Ama accumulation in reproductive organs. Unlike conventional medicine which often suppresses symptoms with hormonal pills, Ayurveda corrects the underlying metabolic dysfunction — improving ovarian function naturally. Treatment targets three levels: clearing Ama from reproductive tissues, strengthening Agni (metabolism) to prevent re-accumulation, and directly nourishing the ovaries through Uttar Basti.',
    causes: [
      'Kapha dominance causing slow metabolism, weight gain, and cyst formation in ovaries',
      'Vata disturbance disrupting the HPO (hypothalamic-pituitary-ovarian) axis',
      'Mandagni (weak digestive fire) creating metabolic toxins that lodge in reproductive tissues',
      'Excess intake of dairy, sugar, processed carbohydrates, and cold foods aggravating Kapha',
      'Sedentary lifestyle reducing pelvic circulation and metabolic rate',
      'Chronic stress disrupting cortisol-insulin-androgen cascade',
    ],
    how_ayurveda_treats:
      'Phase 1 (Detox): Virechan (therapeutic purgation with Trivrit or Triphala) clears accumulated Pitta and Kapha from the system. Udvartana (dry herbal powder massage) stimulates metabolism and reduces subcutaneous fat. Phase 2 (Direct Treatment): Uttar Basti (intra-uterine administration of Phala Ghrita or Shatapushpa Taila) directly nourishes ovarian tissue, reduces cyst size, and promotes follicle maturation. Yoni Dhawan (medicated vaginal wash with Triphala or Panchavalkala) maintains reproductive tract health. Phase 3 (Maintenance): Basti therapy balances Vata and hormonal cycles. Internal medicines — Shatavari, Ashoka, Kumari (Aloe vera), Kanchanara Guggulu — support long-term hormonal regulation. Diet is shifted to Kapha-reducing foods.',
    expected_outcomes:
      'Menstrual regularity typically improves within 2-3 cycles (2-3 months). Acne and hirsutism show visible improvement by month 3-4. Weight loss of 3-5 kg in the first 3 months is common with combined diet + treatment approach. Ovarian cyst size reduction is often visible on follow-up ultrasound at 6 months. Many patients trying to conceive achieve pregnancy within 6-12 months of integrated Ayurvedic treatment.',
    doctors_note:
      'PCOS is not just a reproductive problem — it\'s a metabolic disorder that manifests in the ovaries. I always address gut health, stress, and weight simultaneously. Uttar Basti is our most powerful tool for direct ovarian nourishment, but it works best when the body is first prepared through Panchakarma. I recommend a minimum 6-month treatment plan for lasting results. — Dr. Naresh Padwal',
  },
  {
    id: 'digestive-disorders',
    name: 'Digestive Disorders',
    slug: 'digestive-disorders',
    description:
      'Weak digestion (agni) is at the root of many diseases in Ayurveda. Therapies and dietary correction rekindle digestive fire, clear toxins and restore gut health.',
    symptoms: [
      'Bloating and gas after meals',
      'Irregular bowel movements (constipation or diarrhoea)',
      'Acidity and heartburn',
      'Low appetite or heaviness after eating',
    ],
    recommended_services: ['vaman', 'virechan', 'basti', 'snehan'],
    image: pick(2),
    ayurvedic_perspective:
      'Ayurveda considers Agni (digestive fire) as the foundation of health — "Rogah Sarve Api Mandagnau" (all diseases originate from weak digestion). When Agni is impaired (Mandagni), food is incompletely digested, producing Ama (metabolic toxins) that accumulates first in the GI tract, then spreads throughout the body. There are 13 types of Agni in Ayurveda, with Jatharagni (the main digestive fire) being the master controller. Digestive disorders like IBS, chronic acidity, bloating, and constipation all trace back to specific patterns of Agni dysfunction — Vishama Agni (irregular, Vata-type), Tikshna Agni (hyperactive, Pitta-type), or Manda Agni (sluggish, Kapha-type). Treatment is precisely tailored to which type of Agni disturbance is present.',
    causes: [
      'Mandagni (weakened digestive fire) from irregular eating habits, overeating, or incompatible food combinations',
      'Ama accumulation in the GI lining from chronic poor digestion',
      'Vata disturbance causing irregular peristalsis (IBS-like symptoms)',
      'Pitta aggravation causing hyperacidity, ulcers, and inflammation',
      'Kapha excess causing sluggish digestion, heaviness, and mucus accumulation',
      'Emotional eating and stress directly suppressing Agni through gut-brain axis',
    ],
    how_ayurveda_treats:
      'Step 1 (Deepana-Pachana): Digestive fire is kindled using herbs like Trikatu, Chitrak, and Hingvashtak Churna. This burns existing Ama without creating new toxins. Step 2 (Shodhana/Purification): Based on the dosha involved — Vaman (therapeutic emesis) for Kapha-type sluggish digestion, Virechan (purgation) for Pitta-type acidity and liver congestion, or Basti for Vata-type irregular bowel. Step 3 (Rebuilding): Sansarjana Krama (graduated re-introduction of foods from rice water to normal diet over 7 days) resets gut sensitivity. Probiotic herbs like Kutaja and Bilva rebuild healthy microbiome. Step 4 (Maintenance): Personalised Pathya (dietary regimen) based on Prakriti ensures long-term digestive health.',
    expected_outcomes:
      'Bloating and gas typically reduce within 3-5 days of Deepana-Pachana treatment. Chronic acidity improves within 7-10 days after Virechan. IBS symptoms (alternating constipation-diarrhoea) stabilise within 14-21 days of Basti therapy. Complete gut restoration for long-standing cases takes 2-3 months of combined treatment + dietary discipline. Most patients can reduce or eliminate antacid/PPI dependency within 4-6 weeks.',
    doctors_note:
      'I always say — treat the digestion first, everything else follows. Patients with skin problems, joint pain, or fatigue often find these improve "automatically" when we correct their Agni. The gut is truly the root of health in Ayurveda. I recommend all patients start with a 7-day digestive reset before addressing other concerns. — Dr. Naresh Padwal',
  },
  {
    id: 'skin-disorders',
    name: 'Skin Disorders',
    slug: 'skin-disorders',
    description:
      'Chronic skin conditions often reflect deeper Pitta and blood imbalances. Purification therapies and herbal support cleanse from within for clearer, healthier skin.',
    symptoms: [
      'Recurring rashes or red patches',
      'Itching and inflammation',
      'Dull, uneven, or pigmented skin',
      'Persistent acne or boils',
    ],
    recommended_services: ['raktamokshana', 'virechan', 'vaman', 'dhoopan'],
    image: pick(0),
    ayurvedic_perspective:
      'Ayurveda identifies skin diseases (Kushtha) as manifestations of deep-seated blood (Rakta) and lymph (Rasa) toxicity. The skin is considered a mirror of internal health — when Pitta dosha vitiates the blood, it surfaces as inflammation, rashes, and burning. When Kapha is involved, conditions become chronic, wet, and oozing. Vata involvement causes dryness, scaling, and cracking. Importantly, Ayurveda recognises that most chronic skin conditions cannot be cured by external applications alone — they require internal purification (Shodhana) to remove the Ama that has lodged in Rakta Dhatu (blood tissue). This is why patients often relapse after using steroid creams — the root cause remains untreated.',
    causes: [
      'Pitta aggravation from spicy food, alcohol, sun exposure, and anger',
      'Rakta Dushti (blood vitiation) from incompatible food combinations (Viruddhahara)',
      'Suppressed skin eruptions through prolonged steroid use (driving toxins deeper)',
      'Liver congestion from processed food, medication overload, or alcohol',
      'Kapha-Pitta combination creating chronic, recurring, treatment-resistant conditions',
      'Gut dysbiosis (compromised Agni) allowing toxins to enter the bloodstream and manifest in skin',
    ],
    how_ayurveda_treats:
      'Raktamokshana (blood purification therapy) is the primary treatment — either through Jalaukavacharana (leech therapy) for localised conditions or Siravyadha (venipuncture) for systemic blood toxicity. This directly removes vitiated blood and provides immediate relief. Virechan (therapeutic purgation with herbs like Trivrit, Aragvadha, or Haritaki) purifies the Pitta pathway through the liver and intestines. Vaman (therapeutic emesis) addresses Kapha-dominant skin conditions like chronic eczema with discharge. Dhoopan (herbal fumigation with Neem, Haridra, and Guggulu) provides antimicrobial and healing smoke therapy. Internal medicines — Manjishtha (blood purifier), Neem (antimicrobial), Khadira (skin healer), and Panchatikta Ghrita (medicated ghee for deep tissue nourishment) — work from within.',
    expected_outcomes:
      'Active inflammation and itching typically reduce by 50% within the first week of Raktamokshana + Virechan combination. New eruptions stop appearing within 2-3 weeks. Chronic conditions like psoriasis and eczema require 3-6 months of sustained treatment including 2-3 Panchakarma courses. Pigmentation and scarring improve over 3-6 months with consistent internal medicine + Kumkumadi oil application. Dietary discipline (avoiding incompatible foods) is crucial for preventing relapse.',
    doctors_note:
      'Skin patients often have a long history of steroid use which has suppressed the disease deeper. When we start Ayurvedic treatment, there may be a brief aggravation phase as toxins surface — this is actually a positive sign. I counsel all patients about this before starting. Patience and strict dietary compliance are key — skin healing from within takes time but the results are permanent. — Dr. Naresh Padwal',
  },
  {
    id: 'migraine',
    name: 'Migraine & Headaches',
    slug: 'migraine',
    description:
      'Recurring headaches and migraines can be managed by balancing the doshas, relieving tension and cleansing the head region through Shirodhara and specialised neck therapies.',
    symptoms: [
      'Throbbing head pain (one-sided or bilateral)',
      'Sensitivity to light or sound',
      'Nausea or vomiting during episodes',
      'Tension in neck and shoulders',
    ],
    recommended_services: ['shirodhara', 'nasya', 'manya-basti', 'abhyanga'],
    image: pick(1),
    ayurvedic_perspective:
      'Migraine is classified as Ardhavabhedaka (half-skull splitting pain) in Ayurveda — a condition involving Vata and Pitta doshas affecting the Shira (head) region. Vata causes the throbbing, spasmodic nature of the pain, while Pitta creates the burning, photosensitive component. The condition often involves Tridosha vitiation in chronic cases. Ayurveda uniquely recognises that the head region has its own set of channels (Urdhvajatrugata Srotas) that can be directly accessed and treated through Nasya (nasal therapy) — a route that modern medicine is only recently exploring for drug delivery. The recurrence pattern of migraines reflects underlying doshic cycles that can be broken through systematic Panchakarma and preventive Nasya.',
    causes: [
      'Vata-Pitta aggravation in the head region from stress, irregular sleep, and sensory overload',
      'Cervical spine tension (Manya Stambha) compressing blood vessels and nerves to the head',
      'Sinus congestion (Kapha accumulation) creating pressure headaches',
      'Hormonal fluctuations (especially in women) disturbing Pitta during menstrual cycles',
      'Dietary triggers — fermented foods, aged cheese, chocolate, alcohol (all Pitta-aggravating)',
      'Suppressed emotions and unexpressed anger (Dharaneeya Vega) creating internalised Pitta heat',
    ],
    how_ayurveda_treats:
      'Shirodhara (continuous oil stream on the forehead) calms the hyperactive nervous system, reduces vascular spasm, and pacifies Prana Vata — addressing the neurological root of migraines. Nasya (nasal administration of medicated oils like Anu Taila or Shadbindu Taila) directly clears the head channels, reduces sinus-related triggers, and prevents recurrence — this is the most important preventive therapy. Manya Basti (warm oil pooled over the neck/cervical region) releases muscular tension that often triggers cervicogenic headaches. Internal medicines — Pathyadi Kwath, Shirashuladi Vajra Rasa, and Godanti Bhasma (calcium preparation) — reduce acute episodes. Virechan is performed when Pitta is the dominant dosha.',
    expected_outcomes:
      'During an active 7-day Shirodhara course, migraine frequency typically drops by 60-70%. Nasya performed daily for 7 days, then maintained as Pratimarsha Nasya (2 drops daily), prevents recurrence in most patients. Within 3 months of integrated treatment, many patients reduce from 8-10 migraine days per month to 1-2 or zero. The key is consistent preventive practice — daily Nasya, regular sleep schedule, and identification/avoidance of personal triggers.',
    doctors_note:
      'Migraine is one of the conditions where Ayurveda truly excels. I have seen patients on daily triptans become completely medication-free within 3 months. The secret is Nasya — it\'s simple, takes 2 minutes daily, and directly treats the head channels. I teach every migraine patient self-Nasya on day one. Combined with quarterly Shirodhara sessions, migraine can be effectively managed for life without dependency on painkillers. — Dr. Naresh Padwal',
  },
];
