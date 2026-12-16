import type { Metadata } from 'next';
import Link from 'next/link';
import { Droplets, Wind, Flame, Leaf, Sparkles, CheckCircle2, ArrowRight } from 'lucide-react';
import { Container, Section } from '@/components/ui/section';
import { Heading, Eyebrow } from '@/components/ui/heading';
import { Button } from '@/components/ui/button';
import { Breadcrumbs } from '@/components/ui/breadcrumbs';
import { AeoFaq, type QA } from '@/components/seo/aeo-faq';
import { FinalCta } from '@/components/home/final-cta';
import { JsonLd } from '@/components/seo/json-ld';
import { localAreaJsonLd, speakableJsonLd } from '@/lib/seo';
import { getClinicRating } from '@/lib/google-places';
import { siteConfig } from '@/lib/site';

export const revalidate = 86400;

export const metadata: Metadata = {
  title: 'Panchakarma Treatment in Mumbai — Authentic 5-Step Ayurvedic Detox',
  description:
    'Authentic Panchakarma treatment in Mumbai at Shree Vishwa Mangalya, Girgaon. The classical 5-step Ayurvedic detox — Vaman, Virechan, Basti, Nasya, Raktamokshana — by Dr. Naresh Padwal (BAMS, MD). 4.9★.',
  keywords: [
    'Panchakarma treatment Mumbai',
    'Panchakarma cost Mumbai',
    'Panchakarma centre Girgaon',
    'Ayurvedic detox Mumbai',
    'best Panchakarma Mumbai',
  ],
  alternates: { canonical: '/panchakarma-treatment-mumbai' },
};

const fiveKarmas = [
  { icon: Droplets, name: 'Vaman', desc: 'Therapeutic emesis to clear excess Kapha — helpful for respiratory and metabolic conditions.' },
  { icon: Leaf, name: 'Virechan', desc: 'Medicated purgation to eliminate excess Pitta — supports liver, skin and digestive health.' },
  { icon: Droplets, name: 'Basti', desc: 'Medicated enema, the master Panchakarma therapy — powerful for Vata, pain and neurological issues.' },
  { icon: Wind, name: 'Nasya', desc: 'Nasal administration of medicines — for sinus, migraine, and head/neck conditions.' },
  { icon: Flame, name: 'Raktamokshana', desc: 'Controlled blood purification — for chronic skin disorders and localised inflammation.' },
];

const benefits = [
  'Deep detoxification at the cellular level',
  'Relief from chronic pain and inflammation',
  'Better digestion, metabolism and immunity',
  'Reduced stress and improved sleep',
  'Hormonal balance and renewed energy',
  'Lasting, root-cause results',
];

const faqs: QA[] = [
  {
    question: 'What is Panchakarma treatment?',
    answer:
      'Panchakarma is Ayurveda\u2019s classical five-step detoxification and rejuvenation therapy: Vaman (emesis), Virechan (purgation), Basti (medicated enema), Nasya (nasal therapy) and Raktamokshana (blood purification). It removes accumulated toxins (ama), rebalances the doshas, and restores the body\u2019s natural healing capacity.',
  },
  {
    question: 'How much does Panchakarma treatment cost in Mumbai?',
    answer:
      'At Shree Vishwa Mangalya in Girgaon, individual Panchakarma sessions range from ₹800 to ₹2,500. A complete 7-day Panchakarma course typically costs ₹8,000 to ₹25,000 depending on the therapies prescribed after your consultation.',
  },
  {
    question: 'How many days does Panchakarma take?',
    answer:
      'A typical Panchakarma programme runs 7 to 14 days, including preparation (Snehan and Swedana), the main detox procedures, and a rejuvenation phase. The exact duration is tailored to your condition and constitution.',
  },
  {
    question: 'Where can I get authentic Panchakarma in Mumbai?',
    answer:
      'Authentic Panchakarma is available at Shree Vishwa Mangalya Ayurvedic & Panchakarma Clinic in Girgaon, South Mumbai, supervised by Dr. Naresh Padwal (BAMS, MD Ayurveda). Book online at ' + siteConfig.url + '/appointment or call ' + siteConfig.phoneNumber + '.',
  },
  {
    question: 'Is Panchakarma safe?',
    answer:
      'Yes, when performed by a qualified Ayurvedic physician with proper assessment and authentic medicines. At our clinic every Panchakarma plan is supervised by Dr. Naresh Padwal and preceded by a detailed constitution and health evaluation.',
  },
];

export default async function PanchakarmaMumbaiPage() {
  const rating = await getClinicRating();
  return (
    <>
      <JsonLd data={[localAreaJsonLd('Mumbai', rating), speakableJsonLd(['h1', '.speakable'])]} />
      <Breadcrumbs items={[{ label: 'Panchakarma Treatment in Mumbai', href: '/panchakarma-treatment-mumbai' }]} />

      <section className="relative overflow-hidden border-b border-ivory-300/60 bg-ivory-200">
        <div aria-hidden className="bg-sacred pointer-events-none absolute inset-0" />
        <Container className="relative py-14 text-center sm:py-20">
          <Eyebrow>Authentic Ayurvedic Detox</Eyebrow>
          <Heading as="h1" size="xl">
            Panchakarma Treatment in Mumbai
          </Heading>
          <p className="speakable mx-auto mt-4 max-w-2xl text-base leading-relaxed text-ink-muted sm:text-lg">
            The classical five-step Ayurvedic detox, performed the traditional way at our Girgaon
            clinic by Dr. Naresh Padwal (BAMS, MD). Rebalance your body, mind and energy — at the root.
          </p>
          <div className="mt-8 flex flex-wrap justify-center gap-3">
            <Button href="/appointment" size="lg">Book Your Panchakarma</Button>
            <Button href="/packages" variant="outline" size="lg">View Packages &amp; Pricing</Button>
          </div>
        </Container>
      </section>

      <Section>
        <Container>
          <div className="mx-auto max-w-3xl text-center">
            <Eyebrow>The Five Karmas</Eyebrow>
            <Heading as="h2" size="md">The authentic 5 steps of Panchakarma</Heading>
            <p className="speakable mt-4 leading-relaxed text-ink-muted">
              Panchakarma (&ldquo;five actions&rdquo;) is Ayurveda&apos;s deepest cleansing therapy. Each
              procedure targets specific doshas and toxins, and is prescribed only after a personalised assessment.
            </p>
          </div>
          <div className="mt-10 space-y-3">
            {fiveKarmas.map((k, i) => (
              <div key={k.name} className="flex items-start gap-4 rounded-2xl border border-ivory-300/70 bg-ivory-50 p-5 shadow-soft">
                <span className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-indigo-50 text-indigo-700">
                  <k.icon className="h-5 w-5" aria-hidden />
                </span>
                <div>
                  <h3 className="font-heading text-lg font-semibold text-ink">
                    {i + 1}. {k.name}
                  </h3>
                  <p className="mt-1 text-sm leading-relaxed text-ink-muted">{k.desc}</p>
                </div>
              </div>
            ))}
          </div>
        </Container>
      </Section>

      <Section muted>
        <Container>
          <div className="grid gap-10 lg:grid-cols-2">
            <div>
              <Eyebrow>Benefits</Eyebrow>
              <Heading as="h2" size="md">Why choose Panchakarma</Heading>
              <ul className="mt-6 space-y-3">
                {benefits.map((b) => (
                  <li key={b} className="flex items-start gap-3 text-ink-soft">
                    <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-indigo-600" aria-hidden />
                    {b}
                  </li>
                ))}
              </ul>
            </div>
            <div className="rounded-2xl border border-ivory-300/70 bg-ivory-50 p-6 shadow-soft">
              <Sparkles className="h-8 w-8 text-gold-400" aria-hidden />
              <h3 className="mt-3 font-heading text-xl font-semibold text-ink">Personalised after consultation</h3>
              <p className="mt-2 text-sm leading-relaxed text-ink-muted">
                Your Panchakarma plan is built around your unique constitution and health goals, with
                preparation (Snehan, Swedana), the main therapies, and a rejuvenation phase — all supervised by the doctor.
              </p>
              <Link href="/conditions" className="mt-4 inline-flex items-center gap-1 text-sm font-medium text-indigo-700 hover:underline">
                See conditions we treat <ArrowRight className="h-4 w-4" aria-hidden />
              </Link>
            </div>
          </div>
        </Container>
      </Section>

      <AeoFaq faqs={faqs} title="Panchakarma in Mumbai — Your Questions Answered" />
      <FinalCta />
    </>
  );
}
