import type { Metadata } from 'next';
import Link from 'next/link';
import { Droplets, Wind, Flame, Leaf, Sparkles, CheckCircle2, Star, Shield, Clock, ArrowRight } from 'lucide-react';
import { Container, Section } from '@/components/ui/section';
import { Heading, Eyebrow } from '@/components/ui/heading';
import { Button } from '@/components/ui/button';
import { Reveal } from '@/components/ui/reveal';
import { Breadcrumbs } from '@/components/ui/breadcrumbs';
import { AeoFaq, type QA } from '@/components/seo/aeo-faq';
import { FinalCta } from '@/components/home/final-cta';
import { JsonLd } from '@/components/seo/json-ld';
import { speakableJsonLd } from '@/lib/seo';
import { getClinicRating } from '@/lib/google-places';
import { siteConfig } from '@/lib/site';

export const revalidate = 86400;

export const metadata: Metadata = {
  title: 'Best Panchakarma Centre in India — Authentic 5-Step Ayurvedic Detox',
  description:
    'Looking for the best Panchakarma centre in India? Shree Vishwa Mangalya in Mumbai performs all 5 classical Panchakarma therapies authentically. Dr. Naresh Padwal (BAMS, MD). 4.9★ rated. Patients from across India.',
  keywords: [
    'best Panchakarma centre in India',
    'best Panchakarma hospital India',
    'Panchakarma treatment India',
    'top Panchakarma centre',
    'authentic Panchakarma India',
    'Panchakarma detox India',
    'Panchakarma cost India',
    'best Panchakarma in Mumbai',
    'Panchakarma therapy India',
    'Panchakarma treatment centre near me',
    'classical Panchakarma',
    'five Panchakarma therapies',
    'Panchakarma benefits',
    'Panchakarma for weight loss India',
  ],
  alternates: { canonical: '/best-panchakarma-centre-india' },
  openGraph: {
    title: 'Best Panchakarma Centre in India — Shree Vishwa Mangalya, Mumbai',
    description: 'All 5 classical Panchakarma therapies performed authentically by MD Ayurveda specialist. Patients from across India. 4.9★.',
    url: `${siteConfig.url}/best-panchakarma-centre-india`,
  },
};

const fiveKarmas = [
  {
    icon: Droplets,
    name: 'Vaman (Therapeutic Emesis)',
    sanskrit: 'वमन',
    target: 'Kapha disorders',
    desc: 'Controlled therapeutic vomiting that eliminates accumulated Kapha dosha from the stomach and respiratory tract. Highly effective for asthma, chronic cough, skin diseases, obesity, and diabetes.',
    conditions: ['Asthma', 'Obesity', 'Skin diseases', 'Chronic sinusitis', 'Diabetes (Prameha)'],
  },
  {
    icon: Leaf,
    name: 'Virechan (Therapeutic Purgation)',
    sanskrit: 'विरेचन',
    target: 'Pitta disorders',
    desc: 'Medicated purgation therapy that cleanses the liver, gallbladder, and small intestine of excess Pitta. The most important detox for chronic skin diseases, liver conditions, and hyperacidity.',
    conditions: ['Psoriasis', 'Eczema', 'Liver disorders', 'Chronic acidity', 'Jaundice'],
  },
  {
    icon: Droplets,
    name: 'Basti (Medicated Enema)',
    sanskrit: 'बस्ति',
    target: 'Vata disorders',
    desc: 'Called the "half-treatment" of Ayurveda (Ardha Chikitsa) because of its extraordinary range. Medicated enemas that address the root seat of Vata dosha — the colon — with effects reaching the entire body.',
    conditions: ['Arthritis', 'Back pain', 'Sciatica', 'Paralysis', 'Infertility', 'Neurological issues'],
  },
  {
    icon: Wind,
    name: 'Nasya (Nasal Administration)',
    sanskrit: 'नस्य',
    target: 'Head & neck disorders',
    desc: 'Administration of medicated oils, powders, or ghee through the nasal passage — the gateway to the brain (Shiro Dwara). Clears the head, sinuses, and is powerful for neurological and psychological conditions.',
    conditions: ['Migraine', 'Sinusitis', 'Hair fall', 'Facial paralysis', 'Memory disorders'],
  },
  {
    icon: Flame,
    name: 'Raktamokshana (Blood Purification)',
    sanskrit: 'रक्तमोक्षण',
    target: 'Rakta (blood) disorders',
    desc: 'Controlled blood-letting or purification techniques that cleanse toxic blood from specific areas. Performed with precision for localised inflammatory, skin, and vascular conditions.',
    conditions: ['Chronic eczema', 'Varicose veins', 'Gout', 'Non-healing ulcers', 'Localised swelling'],
  },
];

const whyBest = [
  { icon: Shield, title: 'All 5 Panchakarma performed', desc: 'Many centres offer only 1–2 therapies. We perform all five classical procedures as described in Charaka Samhita.' },
  { icon: Star, title: 'MD Ayurveda-supervised', desc: 'Every procedure personally supervised by Dr. Naresh Padwal (BAMS, MD) — not delegated to technicians.' },
  { icon: Clock, title: 'Proper Poorva Karma (preparation)', desc: 'We follow the complete protocol — Snehan (oleation) and Swedana (steam) before any Panchakarma, never skipping essential steps.' },
  { icon: Leaf, title: 'Authentic medicines & materials', desc: 'Quality medicated oils, ghee preparations, and herbal medicines from trusted Ayurvedic pharmacies — no compromises.' },
  { icon: CheckCircle2, title: 'Paschat Karma (post-procedure care)', desc: 'Detailed post-Panchakarma dietary protocol (Samsarjana Krama) to rebuild digestive fire — the step most centres skip.' },
  { icon: Sparkles, title: '4.9★ with lasting results', desc: '60+ patients rate us among the best for genuine, measurable improvements in chronic conditions.' },
];

const panchakarmaBenefits = [
  'Deep cellular detoxification',
  'Eliminates accumulated toxins (Ama)',
  'Restores dosha balance',
  'Strengthens Agni (digestive fire)',
  'Boosts immunity (Ojas)',
  'Reverses chronic disease progression',
  'Rejuvenates tissues (Dhatu)',
  'Improves mental clarity & emotional balance',
  'Enhances drug efficacy (medicines work better post-detox)',
  'Prevents disease recurrence',
  'Slows ageing (Rasayana effect)',
  'Weight normalisation',
];

const faqs: QA[] = [
  {
    question: 'Which is the best Panchakarma centre in India?',
    answer:
      'Shree Vishwa Mangalya Ayurvedic & Panchakarma Clinic in Mumbai is among India\'s top-rated centres (4.9★ Google) for authentic Panchakarma. We perform all five classical procedures — Vaman, Virechan, Basti, Nasya, and Raktamokshana — supervised by Dr. Naresh Padwal (BAMS, MD Ayurveda). Patients travel from across Maharashtra, Gujarat, Karnataka, and other states.',
  },
  {
    question: 'What is Panchakarma and how does it work?',
    answer:
      'Panchakarma means "five actions" — it\'s a systematic Ayurvedic detoxification protocol consisting of Vaman (emesis), Virechan (purgation), Basti (enema), Nasya (nasal therapy), and Raktamokshana (blood purification). After preparatory oleation and steam therapy, these procedures eliminate deep-seated toxins (Ama) from specific body channels, restoring dosha balance and allowing natural healing.',
  },
  {
    question: 'How much does Panchakarma cost in India?',
    answer:
      'Panchakarma costs in India range from ₹5,000 for a single procedure to ₹50,000+ for comprehensive residential programs. At our Mumbai clinic, individual Panchakarma sessions cost ₹1,500–₹3,000, and complete courses (7–21 days) range from ₹8,000–₹25,000. Pricing depends on which procedures you need — assessed during consultation.',
  },
  {
    question: 'How long does a complete Panchakarma course take?',
    answer:
      'A complete Panchakarma course typically takes 7–21 days depending on your condition severity and which procedures are needed. This includes 3–7 days of Poorva Karma (preparation with Snehan and Swedana), the main Panchakarma procedures, and Paschat Karma (post-procedure rejuvenation diet). Some patients need only specific procedures (3–5 days).',
  },
  {
    question: 'Is Panchakarma painful or uncomfortable?',
    answer:
      'Most Panchakarma procedures are not painful. Preparatory therapies like Abhyanga (oil massage) and Swedana (steam) are deeply relaxing. The main procedures may cause temporary discomfort (mild nausea during Vaman, urgency during Virechan) but are performed gently under medical supervision. Patients typically report feeling lighter, clearer, and more energetic afterwards.',
  },
  {
    question: 'Who should get Panchakarma done?',
    answer:
      'Panchakarma benefits: (1) people with chronic diseases unresponsive to medicines, (2) those with accumulated toxins (fatigue, brain fog, heaviness), (3) anyone seeking seasonal detox and prevention, (4) patients before starting Ayurvedic medicines (detox improves drug efficacy), and (5) healthy individuals for rejuvenation. Not recommended during pregnancy, acute fever, or extreme weakness.',
  },
  {
    question: 'Can Panchakarma cure chronic diseases?',
    answer:
      'Panchakarma doesn\'t "cure" in the instant sense but creates the conditions for lasting healing. By removing deep toxins and restoring dosha balance, it allows the body\'s natural intelligence to repair. Many chronic conditions (arthritis, PCOS, digestive disorders, skin diseases) show significant, lasting improvement after proper Panchakarma — especially when combined with follow-up medicines and lifestyle changes.',
  },
  {
    question: 'What is the difference between Panchakarma and spa Ayurveda?',
    answer:
      'Spa "Ayurveda" typically offers only relaxation massages (Abhyanga, Shirodhara) without clinical assessment, proper preparation, or actual detox procedures. True Panchakarma involves medical consultation, Prakriti analysis, 5–7 days of preparation, specific purification procedures, and post-treatment protocols — all under a doctor\'s supervision. The results are incomparable: spa gives temporary relaxation; Panchakarma creates lasting physiological change.',
  },
];

export default async function BestPanchakarmaIndiaPage() {
  const rating = await getClinicRating();

  const panchakarmaJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'MedicalTherapy',
    name: 'Panchakarma Treatment',
    alternateName: ['Panchakarma Detox', 'Five Purification Therapies', 'Ayurvedic Detoxification'],
    description: 'Classical five-fold Ayurvedic detoxification therapy (Vaman, Virechan, Basti, Nasya, Raktamokshana) for deep cleansing and chronic disease management.',
    url: `${siteConfig.url}/best-panchakarma-centre-india`,
    medicalSpecialty: 'Ayurveda',
    relevantSpecialty: { '@type': 'MedicalSpecialty', name: 'Panchakarma' },
    provider: {
      '@type': 'MedicalClinic',
      '@id': `${siteConfig.url}/#clinic`,
      name: siteConfig.name,
      aggregateRating: {
        '@type': 'AggregateRating',
        ratingValue: String(rating?.value ?? 4.9),
        ratingCount: String(rating?.count ?? 60),
      },
    },
    availableService: fiveKarmas.map((k) => ({
      '@type': 'MedicalTherapy',
      name: k.name,
      description: k.desc,
    })),
  };

  return (
    <>
      <JsonLd data={[panchakarmaJsonLd, speakableJsonLd(['h1', '.speakable'])]} />
      <Breadcrumbs items={[{ label: 'Best Panchakarma Centre in India', href: '/best-panchakarma-centre-india' }]} />

      {/* Hero */}
      <section className="relative overflow-hidden border-b border-ivory-300/60 bg-ivory-200">
        <div aria-hidden className="bg-sacred pointer-events-none absolute inset-0" />
        <Container className="relative py-14 text-center sm:py-20">
          <Eyebrow>Classical 5-Step Detox</Eyebrow>
          <Heading as="h1" size="xl">
            Best Panchakarma Centre in India
          </Heading>
          <p className="speakable mx-auto mt-4 max-w-2xl text-base leading-relaxed text-ink-muted sm:text-lg">
            All five classical Panchakarma therapies performed authentically at Shree Vishwa Mangalya,
            Mumbai. Supervised by Dr. Naresh Padwal (BAMS, MD Ayurveda). 4.9★ rated — patients visit
            from across India for genuine Ayurvedic detoxification and healing.
          </p>
          <div className="mt-8 flex flex-wrap justify-center gap-3">
            <Button href="/appointment" size="lg">Book Panchakarma</Button>
            <Button href="/panchakarma-treatment-mumbai" variant="outline" size="lg">Panchakarma Details</Button>
          </div>
        </Container>
      </section>

      {/* The Five Karmas */}
      <Section>
        <Container>
          <div className="mx-auto max-w-3xl text-center">
            <Eyebrow>The five purification therapies</Eyebrow>
            <Heading as="h2" size="md">
              Complete Panchakarma — all 5 classical procedures
            </Heading>
            <p className="mt-3 text-ink-muted">
              Each therapy targets a specific dosha and body channel. We perform all five — many centres offer only 1–2.
            </p>
          </div>
          <div className="mt-10 space-y-5">
            {fiveKarmas.map((karma) => (
              <Reveal key={karma.name}>
                <div className="rounded-2xl border border-ivory-300/70 bg-ivory-50 p-6 shadow-soft">
                  <div className="flex items-start gap-4">
                    <span className="inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-plum-50 text-plum-600">
                      <karma.icon className="h-6 w-6" aria-hidden />
                    </span>
                    <div className="flex-1">
                      <div className="flex flex-wrap items-baseline gap-2">
                        <h3 className="font-heading text-lg font-semibold text-ink">{karma.name}</h3>
                        <span className="font-devanagari text-sm text-plum-500">{karma.sanskrit}</span>
                        <span className="rounded-full bg-gold-50 px-2 py-0.5 text-[11px] font-medium text-gold-700">
                          {karma.target}
                        </span>
                      </div>
                      <p className="mt-2 text-sm leading-relaxed text-ink-muted">{karma.desc}</p>
                      <div className="mt-3 flex flex-wrap gap-1.5">
                        {karma.conditions.map((c) => (
                          <span key={c} className="rounded-full bg-indigo-50 px-2.5 py-0.5 text-[11px] font-medium text-indigo-700">{c}</span>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>
              </Reveal>
            ))}
          </div>
        </Container>
      </Section>

      {/* Why best */}
      <Section muted>
        <Container>
          <div className="mx-auto max-w-3xl text-center">
            <Eyebrow>What sets us apart</Eyebrow>
            <Heading as="h2" size="md">Why patients across India choose our Panchakarma centre</Heading>
          </div>
          <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {whyBest.map((r) => (
              <Reveal key={r.title}>
                <div className="flex gap-4 rounded-2xl border border-ivory-300/70 bg-ivory-50 p-5 shadow-soft">
                  <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-indigo-50 text-indigo-700">
                    <r.icon className="h-5 w-5" aria-hidden />
                  </span>
                  <div>
                    <h3 className="font-heading text-base font-semibold text-ink">{r.title}</h3>
                    <p className="mt-1 text-sm leading-relaxed text-ink-muted">{r.desc}</p>
                  </div>
                </div>
              </Reveal>
            ))}
          </div>
        </Container>
      </Section>

      {/* Benefits grid */}
      <Section>
        <Container>
          <div className="mx-auto max-w-3xl">
            <div className="text-center">
              <Eyebrow>Proven results</Eyebrow>
              <Heading as="h2" size="md">Benefits of authentic Panchakarma</Heading>
            </div>
            <div className="mt-8 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {panchakarmaBenefits.map((b) => (
                <div key={b} className="flex items-start gap-2 rounded-lg bg-plum-50/40 px-4 py-3 text-sm text-plum-800">
                  <Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-plum-500" aria-hidden />
                  {b}
                </div>
              ))}
            </div>
          </div>
        </Container>
      </Section>

      {/* Long-form content */}
      <Section muted>
        <Container>
          <article className="prose-ayurveda mx-auto max-w-3xl">
            <Heading as="h2" size="md">Finding the Best Panchakarma Centre in India</Heading>
            <p className="mt-4 text-ink-soft leading-relaxed">
              India has thousands of clinics claiming to offer Panchakarma, but true classical Panchakarma
              — as described by Acharya Charaka and Acharya Sushruta — requires specific clinical expertise,
              infrastructure, and commitment to protocol that most centres simply don&apos;t have. Here&apos;s what
              separates authentic Panchakarma from the commercialised version:
            </p>

            <Heading as="h3" size="sm" className="mt-8">The 3 phases most centres skip</Heading>
            <p className="mt-3 text-ink-soft leading-relaxed">
              Classical Panchakarma has three mandatory phases: <strong>Poorva Karma</strong> (preparation — 3–7 days
              of internal oleation with medicated ghee/oil + external Snehan and Swedana), the <strong>Pradhana
              Karma</strong> (main procedure), and <strong>Paschat Karma</strong> (post-procedure regimen — graded diet
              called Samsarjana Krama that rebuilds digestive fire). Most commercial centres skip Poorva Karma
              (jumping straight to massage) and ignore Paschat Karma entirely. This is why their results don&apos;t
              last. At Shree Vishwa Mangalya, we follow all three phases meticulously.
            </p>

            <Heading as="h3" size="sm" className="mt-8">Doctor-supervised vs. technician-performed</Heading>
            <p className="mt-3 text-ink-soft leading-relaxed">
              At many centres, Panchakarma is delegated to therapists or technicians while the doctor
              may not even see the patient during procedures. At our clinic, Dr. Naresh Padwal (MD Ayurveda)
              personally assesses each patient, designs the protocol, determines dosage and timing, supervises
              critical procedures, and adjusts the plan based on daily response. This clinical involvement
              is what makes Panchakarma a medical treatment rather than a spa ritual.
            </p>

            <Heading as="h3" size="sm" className="mt-8">Who travels to Mumbai for Panchakarma?</Heading>
            <p className="mt-3 text-ink-soft leading-relaxed">
              We regularly treat patients from Gujarat (Ahmedabad, Surat, Vadodara), Karnataka (Bangalore),
              Goa, Rajasthan, Maharashtra (Pune, Nashik, Nagpur), and even Delhi-NCR. These are typically
              patients with chronic conditions (severe arthritis, long-standing PCOS, autoimmune disorders)
              who have tried local options without satisfactory results. Our combination of clinical depth,
              authentic procedures, and proven track record (4.9★ rating) is what attracts them.
            </p>

            <Heading as="h3" size="sm" className="mt-8">Panchakarma vs. Kerala Ayurveda</Heading>
            <p className="mt-3 text-ink-soft leading-relaxed">
              While Kerala is famous for Ayurvedic tourism, there&apos;s an important distinction: many Kerala
              centres focus on relaxation Ayurveda (Keraleeya treatments like Pizhichil, Kizhi, Dhara)
              which are excellent for rejuvenation but different from classical Panchakarma designed for
              disease treatment. Our clinic follows the Charaka Samhita tradition, offering Panchakarma
              specifically as a therapeutic intervention for chronic diseases — not as a holiday wellness
              package. Both have their place, but for treating disease, classical Panchakarma is the answer.
            </p>
          </article>
        </Container>
      </Section>

      {/* Cross-links */}
      <Section>
        <Container>
          <div className="mx-auto max-w-2xl text-center">
            <Heading as="h2" size="sm">Related pages</Heading>
            <div className="mt-6 flex flex-wrap justify-center gap-3">
              <Button href="/panchakarma-treatment-mumbai" variant="outline" size="sm">
                Panchakarma in Mumbai <ArrowRight className="ml-1 h-3.5 w-3.5" aria-hidden />
              </Button>
              <Button href="/best-ayurvedic-clinic-india" variant="outline" size="sm">
                Best Ayurvedic Clinic India <ArrowRight className="ml-1 h-3.5 w-3.5" aria-hidden />
              </Button>
              <Button href="/treatments" variant="outline" size="sm">
                All Treatments <ArrowRight className="ml-1 h-3.5 w-3.5" aria-hidden />
              </Button>
              <Button href="/conditions" variant="outline" size="sm">
                Conditions We Treat <ArrowRight className="ml-1 h-3.5 w-3.5" aria-hidden />
              </Button>
            </div>
          </div>
        </Container>
      </Section>

      <AeoFaq faqs={faqs} title="Panchakarma Treatment in India — FAQs" muted />
      <FinalCta
        title="Experience authentic Panchakarma"
        subtitle="Book a consultation and let Dr. Padwal assess which Panchakarma therapies are right for your condition. Patients from across India trust our classical approach."
      />
    </>
  );
}
