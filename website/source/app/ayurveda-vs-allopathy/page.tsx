import type { Metadata } from 'next';
import Link from 'next/link';
import { CheckCircle2, XCircle, ArrowRight } from 'lucide-react';
import { Container, Section } from '@/components/ui/section';
import { Heading, Eyebrow } from '@/components/ui/heading';
import { Button } from '@/components/ui/button';
import { Breadcrumbs } from '@/components/ui/breadcrumbs';
import { AeoFaq, type QA } from '@/components/seo/aeo-faq';
import { FinalCta } from '@/components/home/final-cta';
import { JsonLd } from '@/components/seo/json-ld';
import { speakableJsonLd } from '@/lib/seo';
import { siteConfig } from '@/lib/site';

export const revalidate = 86400;

export const metadata: Metadata = {
  title: 'Ayurveda vs Allopathy — Which Is Better? Honest Comparison',
  description:
    'Ayurveda vs Allopathy: a balanced, honest comparison. When to choose Ayurvedic treatment, when allopathy is better, and how they can work together. By Dr. Naresh Padwal (BAMS, MD Ayurveda).',
  keywords: [
    'Ayurveda vs Allopathy',
    'Ayurveda vs modern medicine',
    'Ayurvedic treatment vs allopathic',
    'is Ayurveda better than allopathy',
    'Ayurveda or allopathy which is better',
    'difference between Ayurveda and allopathy',
    'Ayurveda benefits over allopathy',
    'when to choose Ayurveda',
    'Ayurveda for chronic disease',
    'Ayurveda complementary medicine',
    'can Ayurveda and allopathy be taken together',
    'Ayurveda vs Western medicine',
  ],
  alternates: { canonical: '/ayurveda-vs-allopathy' },
  openGraph: {
    title: 'Ayurveda vs Allopathy — Honest Comparison by MD Ayurveda Doctor',
    description: 'When Ayurveda excels, when allopathy is needed, and how they complement each other. Evidence-based perspective.',
    url: `${siteConfig.url}/ayurveda-vs-allopathy`,
  },
};

const comparisonTable = [
  { aspect: 'Approach', ayurveda: 'Treats root cause (Nidana)', allopathy: 'Treats symptoms primarily' },
  { aspect: 'Personalisation', ayurveda: 'Based on individual constitution (Prakriti)', allopathy: 'Standard protocols for all patients' },
  { aspect: 'Side effects', ayurveda: 'Minimal (natural medicines)', allopathy: 'Can have significant side effects' },
  { aspect: 'Chronic diseases', ayurveda: 'Excellent — addresses underlying imbalance', allopathy: 'Manages symptoms long-term' },
  { aspect: 'Acute emergencies', ayurveda: 'Limited — not for trauma/critical care', allopathy: 'Excellent — surgery, ICU, emergencies' },
  { aspect: 'Speed of relief', ayurveda: 'Gradual but lasting', allopathy: 'Fast but may recur when stopped' },
  { aspect: 'Prevention', ayurveda: 'Strong — Dinacharya, Ritucharya, Rasayana', allopathy: 'Vaccines, screening (limited lifestyle focus)' },
  { aspect: 'Cost (long-term)', ayurveda: 'Lower — no lifelong medication dependency', allopathy: 'Higher — ongoing prescriptions, tests' },
  { aspect: 'Mental health', ayurveda: 'Holistic — body-mind-spirit approach', allopathy: 'Pharmacological (SSRIs, anxiolytics)' },
  { aspect: 'Diet & lifestyle', ayurveda: 'Central to treatment (Pathya-Apathya)', allopathy: 'Often secondary/advisory' },
];

const ayurvedaExcels = [
  'Chronic joint pain & arthritis (Sandhivata)',
  'Back pain, sciatica & cervical spondylosis',
  'PCOS, irregular periods & infertility',
  'Digestive disorders — IBS, chronic acidity, bloating',
  'Skin diseases — eczema, psoriasis, chronic rashes',
  'Stress, anxiety & insomnia',
  'Migraine & chronic headaches',
  'Obesity & metabolic syndrome',
  'Autoimmune conditions',
  'Post-surgical recovery & rehabilitation',
  'Lifestyle disease prevention',
  'Immunity building & rejuvenation',
];

const allopathyBetter = [
  'Acute trauma & surgical emergencies',
  'Heart attacks, strokes & critical care',
  'Severe infections requiring antibiotics',
  'Cancer treatment (surgery, chemo, radiation)',
  'Organ transplants',
  'Fractures & orthopaedic surgery',
  'Acute appendicitis, gallstones (surgical)',
  'Type 1 diabetes (insulin-dependent)',
  'Severe psychiatric episodes',
  'Emergency childbirth complications',
];

const faqs: QA[] = [
  {
    question: 'Is Ayurveda better than allopathy?',
    answer:
      'Neither is universally "better" — they excel in different areas. Ayurveda is superior for chronic diseases (arthritis, PCOS, digestive issues, skin diseases) where root-cause treatment delivers lasting results. Allopathy is essential for acute emergencies, surgery, and critical care. The smartest approach is integrative — using each system for what it does best.',
  },
  {
    question: 'Can Ayurvedic and allopathic medicines be taken together?',
    answer:
      'Yes, in most cases they can be safely combined under qualified medical guidance. At our clinic, Dr. Padwal (MD Ayurveda) reviews your allopathic medications and designs a compatible Ayurvedic plan. Many patients successfully reduce allopathic dependency over time as Ayurvedic treatment shows results — always gradually and under supervision.',
  },
  {
    question: 'Why do people choose Ayurveda over allopathy for chronic diseases?',
    answer:
      'For chronic conditions, allopathy often provides lifelong symptom management without addressing the root cause — meaning you stay on medicines indefinitely. Ayurveda identifies the underlying dosha imbalance and treats it through Panchakarma detox, herbal medicines, and lifestyle correction. This creates lasting improvement and often eliminates the need for continued medication.',
  },
  {
    question: 'Is Ayurvedic treatment scientifically proven?',
    answer:
      'Ayurveda has thousands of years of clinical evidence and increasingly published research. The WHO recognises Ayurveda as a traditional medicine system. AYUSH Ministry promotes evidence-based Ayurveda research. Multiple clinical trials show efficacy for conditions like rheumatoid arthritis, IBS, psoriasis, and PCOS. Our treatments follow protocols from classical texts (Charaka Samhita, Sushruta Samhita) validated by centuries of clinical practice.',
  },
  {
    question: 'When should I choose Ayurveda vs going to an allopathic doctor?',
    answer:
      'Choose Ayurveda for: chronic conditions not resolving with allopathy, lifestyle diseases, preventive health, detoxification, and conditions with significant allopathic side effects. Choose allopathy for: acute emergencies, severe infections, trauma/surgery, and diagnostic clarity (scans, blood tests). For many chronic conditions, starting Ayurveda alongside allopathy and gradually transitioning is the wisest approach.',
  },
  {
    question: 'Does Ayurveda work for conditions where allopathy has failed?',
    answer:
      'Yes — many patients come to Ayurveda specifically because allopathic treatment plateaued. Conditions like chronic arthritis managed with painkillers, PCOS controlled with hormones, IBS treated with antispasmodics, and psoriasis suppressed with steroids often respond well to Ayurvedic root-cause treatment because the approach is fundamentally different.',
  },
  {
    question: 'How long does Ayurvedic treatment take compared to allopathy?',
    answer:
      'Ayurvedic treatment typically takes longer to show initial results (2–6 weeks vs immediate relief with allopathic medicines). However, the results are more lasting. Allopathy often provides quick symptom relief but requires ongoing medication. Ayurveda addresses the root cause, so once treated, the condition often doesn\'t recur — making it faster in the long run for chronic diseases.',
  },
  {
    question: 'Is Ayurveda safe? Does it have side effects?',
    answer:
      'Authentic Ayurvedic treatment by a qualified BAMS/MD doctor is extremely safe with minimal side effects. All medicines are natural (herbal, mineral-based classical formulations). Unlike allopathic medicines that can damage liver/kidneys with long-term use, Ayurvedic medicines typically support organ function. The key is getting treatment from a qualified doctor — not self-medicating with random supplements.',
  },
];

export default function AyurvedaVsAllopathyPage() {
  const articleJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'Article',
    headline: 'Ayurveda vs Allopathy — Which Is Better? An Honest Comparison',
    description: 'A balanced comparison of Ayurveda and Allopathy by an MD Ayurveda doctor. When to choose each system and how they complement each other.',
    author: {
      '@type': 'Physician',
      name: 'Dr. Naresh Padwal',
      url: `${siteConfig.url}/doctor`,
      qualification: 'BAMS, MD (Ayurveda)',
    },
    publisher: { '@id': `${siteConfig.url}/#clinic` },
    mainEntityOfPage: `${siteConfig.url}/ayurveda-vs-allopathy`,
    datePublished: '2024-06-01',
    dateModified: new Date().toISOString().split('T')[0],
  };

  return (
    <>
      <JsonLd data={[articleJsonLd, speakableJsonLd(['h1', '.speakable', '.comparison-intro'])]} />
      <Breadcrumbs items={[{ label: 'Ayurveda vs Allopathy', href: '/ayurveda-vs-allopathy' }]} />

      {/* Hero */}
      <section className="relative overflow-hidden border-b border-ivory-300/60 bg-ivory-200">
        <div aria-hidden className="bg-sacred pointer-events-none absolute inset-0" />
        <Container className="relative py-14 text-center sm:py-20">
          <Eyebrow>Balanced, Honest Perspective</Eyebrow>
          <Heading as="h1" size="xl">
            Ayurveda vs Allopathy
          </Heading>
          <p className="comparison-intro mx-auto mt-4 max-w-2xl text-base leading-relaxed text-ink-muted sm:text-lg">
            A balanced comparison by Dr. Naresh Padwal (BAMS, MD Ayurveda). Both systems have strengths —
            the key is knowing when each excels, and how they can complement each other for the best patient outcomes.
          </p>
        </Container>
      </section>

      {/* Comparison Table */}
      <Section>
        <Container>
          <div className="mx-auto max-w-4xl">
            <Eyebrow>Side-by-side comparison</Eyebrow>
            <Heading as="h2" size="md">How Ayurveda and Allopathy compare</Heading>
            <div className="mt-8 overflow-hidden rounded-2xl border border-ivory-300/70 shadow-soft">
              <div className="grid grid-cols-3 bg-indigo-700 px-4 py-3 text-sm font-medium text-ivory-50">
                <span>Aspect</span>
                <span>Ayurveda</span>
                <span>Allopathy</span>
              </div>
              {comparisonTable.map((row, i) => (
                <div key={row.aspect} className={`grid grid-cols-3 gap-2 px-4 py-3 text-sm ${i % 2 ? 'bg-ivory-100' : 'bg-ivory-50'}`}>
                  <span className="font-medium text-ink">{row.aspect}</span>
                  <span className="text-ink-soft">{row.ayurveda}</span>
                  <span className="text-ink-soft">{row.allopathy}</span>
                </div>
              ))}
            </div>
          </div>
        </Container>
      </Section>

      {/* Where each excels */}
      <Section muted>
        <Container>
          <div className="mx-auto max-w-4xl">
            <div className="grid gap-8 lg:grid-cols-2">
              {/* Ayurveda excels */}
              <div>
                <Eyebrow>Choose Ayurveda for</Eyebrow>
                <Heading as="h2" size="sm">Where Ayurveda excels</Heading>
                <div className="mt-6 space-y-2">
                  {ayurvedaExcels.map((item) => (
                    <div key={item} className="flex items-start gap-2 rounded-lg bg-ivory-50 px-4 py-2.5 text-sm">
                      <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-indigo-600" aria-hidden />
                      <span className="text-ink-soft">{item}</span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Allopathy better */}
              <div>
                <Eyebrow>Choose Allopathy for</Eyebrow>
                <Heading as="h2" size="sm">Where Allopathy is essential</Heading>
                <div className="mt-6 space-y-2">
                  {allopathyBetter.map((item) => (
                    <div key={item} className="flex items-start gap-2 rounded-lg bg-ivory-50 px-4 py-2.5 text-sm">
                      <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-lotus-500" aria-hidden />
                      <span className="text-ink-soft">{item}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </Container>
      </Section>

      {/* Long-form article */}
      <Section>
        <Container>
          <article className="prose-ayurveda mx-auto max-w-3xl">
            <Heading as="h2" size="md">Understanding the Ayurveda vs Allopathy Debate</Heading>

            <p className="mt-4 text-ink-soft leading-relaxed">
              The &ldquo;Ayurveda vs Allopathy&rdquo; question is one of the most searched health topics in India,
              and for good reason. As an MD Ayurveda doctor who respects both systems, I want to offer
              a genuinely balanced perspective rather than the partisan arguments you&apos;ll find elsewhere.
            </p>

            <Heading as="h3" size="sm" className="mt-8">The fundamental difference in approach</Heading>
            <p className="mt-3 text-ink-soft leading-relaxed">
              Allopathy (modern Western medicine) is built on the principle of identifying the disease
              and applying a standardised treatment protocol. If you have rheumatoid arthritis, you get
              DMARDs. If you have PCOS, you get hormonal pills. The treatment targets the disease label.
            </p>
            <p className="mt-3 text-ink-soft leading-relaxed">
              Ayurveda asks a different question: <em>Why did THIS person develop THIS condition?</em> Two
              patients with the same arthritis may receive completely different treatments because their
              constitution, lifestyle, digestive capacity (Agni), and toxin accumulation (Ama) patterns
              are different. This individualisation is Ayurveda&apos;s greatest strength for chronic disease.
            </p>

            <Heading as="h3" size="sm" className="mt-8">When Ayurveda delivers what allopathy cannot</Heading>
            <p className="mt-3 text-ink-soft leading-relaxed">
              For chronic diseases — arthritis managed with painkillers for years, PCOS controlled with
              birth control pills, IBS treated with antispasmodics, skin diseases suppressed with steroids —
              Ayurveda offers something fundamentally different. Through Panchakarma detoxification and
              constitutional correction, many patients achieve lasting improvement that symptomatic
              treatment never delivered. This is not anti-allopathy rhetoric; it&apos;s a different therapeutic
              mechanism addressing what standardised protocols often miss.
            </p>

            <Heading as="h3" size="sm" className="mt-8">When allopathy is non-negotiable</Heading>
            <p className="mt-3 text-ink-soft leading-relaxed">
              Any honest Ayurvedic doctor will tell you: for acute emergencies, surgery, severe infections,
              critical care, and cancer treatment — allopathy is indispensable. I actively refer patients
              for MRI/CT scans, blood work, and specialist consultations when needed. The diagnostic tools
              of modern medicine are invaluable even when Ayurveda provides the treatment.
            </p>

            <Heading as="h3" size="sm" className="mt-8">The integrative approach: the future of medicine</Heading>
            <p className="mt-3 text-ink-soft leading-relaxed">
              The wisest patients don&apos;t choose Ayurveda <em>vs</em> allopathy — they use both intelligently.
              At our clinic, many patients come with allopathic diagnoses (MRI reports, blood tests) which
              help us understand the condition precisely, then receive Ayurvedic treatment that addresses
              the root cause. Over time, as Ayurvedic treatment shows results, allopathic medicines are
              gradually reduced under guidance. This integrated approach combines the diagnostic precision
              of modern medicine with the therapeutic depth of Ayurveda.
            </p>

            <Heading as="h3" size="sm" className="mt-8">A doctor&apos;s honest recommendation</Heading>
            <p className="mt-3 text-ink-soft leading-relaxed">
              If you have a chronic condition that hasn&apos;t resolved with allopathic treatment, or you&apos;re
              tired of managing symptoms without improvement, Ayurveda deserves a serious try — but from
              a qualified BAMS/MD doctor, not a spa or supplement seller. If you have an acute emergency,
              go to a hospital first. And if you&apos;re healthy, Ayurvedic preventive practices (Dinacharya,
              seasonal Panchakarma, Rasayana) can keep you that way far better than annual health checkups alone.
            </p>
          </article>
        </Container>
      </Section>

      {/* Cross-links */}
      <Section muted>
        <Container>
          <div className="mx-auto max-w-2xl text-center">
            <Heading as="h2" size="sm">Explore Ayurvedic treatment</Heading>
            <p className="mt-2 text-sm text-ink-muted">Ready to experience authentic Ayurveda for your condition?</p>
            <div className="mt-6 flex flex-wrap justify-center gap-3">
              <Button href="/treatments" variant="outline" size="sm">
                All Treatments <ArrowRight className="ml-1 h-3.5 w-3.5" aria-hidden />
              </Button>
              <Button href="/conditions" variant="outline" size="sm">
                Conditions We Treat <ArrowRight className="ml-1 h-3.5 w-3.5" aria-hidden />
              </Button>
              <Button href="/panchakarma-treatment-mumbai" variant="outline" size="sm">
                Panchakarma <ArrowRight className="ml-1 h-3.5 w-3.5" aria-hidden />
              </Button>
              <Button href="/doctor" variant="outline" size="sm">
                About Dr. Padwal <ArrowRight className="ml-1 h-3.5 w-3.5" aria-hidden />
              </Button>
            </div>
          </div>
        </Container>
      </Section>

      <AeoFaq faqs={faqs} title="Ayurveda vs Allopathy — FAQs" />
      <FinalCta
        title="Try authentic Ayurveda for your chronic condition"
        subtitle="If allopathic treatment hasn't delivered lasting results, book a consultation with Dr. Padwal. We'll assess your condition honestly and tell you whether Ayurveda can help."
      />
    </>
  );
}
