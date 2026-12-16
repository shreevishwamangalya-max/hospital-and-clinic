import type { Metadata } from 'next';
import Link from 'next/link';
import { Star, CheckCircle2, Award, Leaf, Globe, Heart, Shield, Sparkles, ArrowRight } from 'lucide-react';
import { getServices } from '@/lib/data';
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
  title: 'Best Ayurvedic Clinic in India — Authentic Panchakarma Treatment Centre',
  description:
    'Looking for the best Ayurvedic clinic in India? Shree Vishwa Mangalya in Mumbai offers authentic Panchakarma, classical Ayurvedic healing by Dr. Naresh Padwal (BAMS, MD). 4.9★ rated. Patients visit from across India.',
  keywords: [
    'best Ayurvedic clinic in India',
    'top Ayurvedic hospital India',
    'best Panchakarma centre India',
    'authentic Ayurveda clinic India',
    'best Ayurvedic doctor India',
    'top rated Ayurvedic clinic',
    'Ayurvedic treatment centre India',
    'best Panchakarma hospital in India',
    'classical Ayurveda India',
    'Ayurvedic clinic near me',
  ],
  alternates: { canonical: '/best-ayurvedic-clinic-india' },
  openGraph: {
    title: 'Best Ayurvedic Clinic in India — Shree Vishwa Mangalya',
    description: 'Authentic Panchakarma & classical Ayurveda in Mumbai. 4.9★ rated. Patients from across India trust our root-cause approach.',
    url: `${siteConfig.url}/best-ayurvedic-clinic-india`,
  },
};

const reasons = [
  { icon: Award, title: 'MD-qualified Ayurvedic physician', desc: 'Dr. Naresh Padwal (BAMS, MD Ayurveda) has 10+ years of clinical experience with thousands of patients treated successfully.' },
  { icon: Leaf, title: 'Authentic classical Panchakarma', desc: 'We perform all five Panchakarma therapies (Vaman, Virechan, Basti, Nasya, Raktamokshana) exactly as prescribed in Charaka Samhita — no shortcuts.' },
  { icon: Star, title: '4.9★ Google rating', desc: '60+ verified patient reviews praising lasting results, personalised care, and genuine Ayurvedic expertise.' },
  { icon: Shield, title: 'Root-cause healing philosophy', desc: 'Every treatment plan begins with Prakriti (constitution) analysis and Nidan Panchak (disease pathology) — treating the cause, not masking symptoms.' },
  { icon: Heart, title: 'Compassionate, personalised care', desc: 'Each patient receives a customised treatment protocol, dietary guidance, and lifestyle recommendations tailored to their unique constitution.' },
  { icon: Globe, title: 'Patients from across India', desc: 'We serve patients travelling from Maharashtra, Gujarat, Karnataka, Delhi, and other states seeking authentic Ayurvedic treatment in Mumbai.' },
];

const whatMakesBest = [
  'BAMS + MD qualified doctor supervising every treatment',
  'All 5 classical Panchakarma therapies available',
  'Pure, authentic herbal medicines (no shortcuts or substitutes)',
  'Prakriti-based personalised treatment plans',
  'Hygienic, modern clinic with traditional values',
  'Transparent pricing — no hidden charges',
  'Follow-up care and dietary guidance included',
  'Convenient location in South Mumbai with good connectivity',
];

const treatedConditions = [
  'Chronic pain & arthritis',
  'Back pain & sciatica',
  'PCOS & hormonal imbalance',
  'Stress, anxiety & insomnia',
  'Digestive disorders (IBS, acidity)',
  'Skin diseases (eczema, psoriasis)',
  'Migraine & chronic headaches',
  'Obesity & metabolic disorders',
  'Infertility (male & female)',
  'Autoimmune conditions',
  'Cervical & lumbar spondylosis',
  'Paralysis & neurological issues',
];

const faqs: QA[] = [
  {
    question: 'Which is the best Ayurvedic clinic in India?',
    answer:
      'Shree Vishwa Mangalya Ayurvedic & Panchakarma Clinic in Mumbai is among the top-rated Ayurvedic clinics in India with a 4.9-star Google rating. Led by Dr. Naresh Padwal (BAMS, MD Ayurveda), it offers authentic classical Panchakarma and personalised root-cause treatment. Patients visit from across Maharashtra, Gujarat, Karnataka, and other states.',
  },
  {
    question: 'What should I look for in the best Ayurvedic clinic?',
    answer:
      'The best Ayurvedic clinic should have: (1) A qualified BAMS/MD Ayurveda doctor, (2) authentic Panchakarma facilities, (3) personalised Prakriti-based treatment, (4) high patient ratings with verified reviews, (5) clean, hygienic treatment rooms, (6) transparent pricing, and (7) proper follow-up care. Our clinic meets all these criteria.',
  },
  {
    question: 'Is Ayurvedic treatment effective for chronic diseases?',
    answer:
      'Yes. Ayurvedic treatment, especially Panchakarma, is highly effective for chronic conditions like arthritis, back pain, PCOS, digestive disorders, skin diseases, and stress-related issues. Unlike symptomatic treatment, Ayurveda addresses the root cause (Nidana) through detoxification, herbal medicines, diet, and lifestyle modifications for lasting results.',
  },
  {
    question: 'How much does Panchakarma treatment cost in India?',
    answer:
      'Panchakarma costs vary widely across India — from ₹5,000 to ₹50,000+ depending on the clinic, city, duration, and therapies included. At our Mumbai clinic, individual sessions range from ₹800–₹2,500, and complete Panchakarma courses from ₹8,000–₹25,000. We recommend booking a consultation for exact pricing based on your condition.',
  },
  {
    question: 'Can I visit from another state for treatment?',
    answer:
      'Absolutely. Many of our patients travel from Gujarat, Karnataka, Goa, Rajasthan, Delhi, and other states. Our clinic is centrally located in Girgaon, South Mumbai — easily accessible from Mumbai airport (45 min) and major railway stations. We can help plan your treatment schedule to optimise your stay.',
  },
  {
    question: 'What is the difference between Ayurvedic clinic and Ayurvedic hospital?',
    answer:
      'An Ayurvedic hospital typically offers inpatient (residential) care with beds, while an Ayurvedic clinic provides outpatient consultations and therapies. Our clinic offers comprehensive outpatient Panchakarma and Ayurvedic treatment — patients come for their sessions and return home the same day. For conditions requiring daily therapies, we design convenient schedules.',
  },
  {
    question: 'Is your clinic registered and certified?',
    answer:
      'Yes. Our clinic is properly registered, and Dr. Naresh Padwal holds valid registration with the Maharashtra Council of Indian Medicine. He has completed both BAMS and MD in Ayurveda from recognised universities, with over 10 years of clinical practice.',
  },
];

export default async function BestClinicIndiaPage() {
  const services = (await getServices()).slice(0, 8);
  const rating = await getClinicRating();

  const clinicNationalJsonLd = {
    '@context': 'https://schema.org',
    '@type': ['MedicalClinic', 'LocalBusiness'],
    '@id': `${siteConfig.url}/#clinic`,
    name: siteConfig.name,
    url: siteConfig.url,
    telephone: siteConfig.phoneNumber,
    image: `${siteConfig.url}/logo.png`,
    description: 'One of India\'s top-rated Ayurvedic clinics offering authentic Panchakarma and classical Ayurvedic treatment in Mumbai.',
    medicalSpecialty: ['Ayurveda', 'Panchakarma', 'Alternative Medicine'],
    areaServed: [
      { '@type': 'Country', name: 'India' },
      { '@type': 'State', name: 'Maharashtra' },
      { '@type': 'City', name: 'Mumbai' },
    ],
    address: {
      '@type': 'PostalAddress',
      streetAddress: siteConfig.addressParts.street,
      addressLocality: siteConfig.addressParts.locality,
      addressRegion: siteConfig.addressParts.region,
      postalCode: siteConfig.addressParts.postalCode,
      addressCountry: 'IN',
    },
    aggregateRating: {
      '@type': 'AggregateRating',
      ratingValue: String(rating?.value ?? 4.9),
      bestRating: '5',
      ratingCount: String(rating?.count ?? 60),
    },
    hasCredential: [
      { '@type': 'EducationalOccupationalCredential', credentialCategory: 'BAMS' },
      { '@type': 'EducationalOccupationalCredential', credentialCategory: 'MD (Ayurveda)' },
    ],
    knowsAbout: ['Panchakarma', 'Ayurveda', 'Chronic Pain Management', 'PCOS Treatment', 'Arthritis', 'Detoxification'],
  };

  return (
    <>
      <JsonLd data={[clinicNationalJsonLd, speakableJsonLd(['h1', '.speakable'])]} />
      <Breadcrumbs items={[{ label: 'Best Ayurvedic Clinic in India', href: '/best-ayurvedic-clinic-india' }]} />

      {/* Hero */}
      <section className="relative overflow-hidden border-b border-ivory-300/60 bg-ivory-200">
        <div aria-hidden className="bg-sacred pointer-events-none absolute inset-0" />
        <Container className="relative py-14 text-center sm:py-20">
          <Eyebrow>Trusted Across India</Eyebrow>
          <Heading as="h1" size="xl">
            Best Ayurvedic Clinic in India
          </Heading>
          <p className="speakable mx-auto mt-4 max-w-2xl text-base leading-relaxed text-ink-muted sm:text-lg">
            Authentic Panchakarma and classical Ayurvedic healing in Mumbai by Dr. Naresh Padwal
            (BAMS, MD Ayurveda). 4.9★ rated with patients visiting from across India for genuine,
            root-cause treatment that delivers lasting results.
          </p>
          <div className="mt-8 flex flex-wrap justify-center gap-3">
            <Button href="/appointment" size="lg">Book a Consultation</Button>
            <Button href="/treatments" variant="outline" size="lg">View All Treatments</Button>
          </div>
        </Container>
      </section>

      {/* Why Best */}
      <Section>
        <Container>
          <div className="mx-auto max-w-3xl text-center">
            <Eyebrow>Why patients across India choose us</Eyebrow>
            <Heading as="h2" size="md">
              What makes Shree Vishwa Mangalya one of India&apos;s top Ayurvedic clinics
            </Heading>
          </div>
          <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {reasons.map((r) => (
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

      {/* Checklist */}
      <Section muted>
        <Container>
          <div className="mx-auto max-w-3xl">
            <div className="text-center">
              <Eyebrow>Quality standards</Eyebrow>
              <Heading as="h2" size="md">What the best Ayurvedic clinic must have</Heading>
              <p className="mt-3 text-ink-muted">Every point below is what we deliver to every patient:</p>
            </div>
            <div className="mt-8 grid gap-3 sm:grid-cols-2">
              {whatMakesBest.map((item) => (
                <div key={item} className="flex items-start gap-3 rounded-xl border border-ivory-300/50 bg-ivory-50 p-4">
                  <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-indigo-600" aria-hidden />
                  <span className="text-sm text-ink-soft">{item}</span>
                </div>
              ))}
            </div>
          </div>
        </Container>
      </Section>

      {/* Conditions */}
      <Section>
        <Container>
          <div className="mx-auto max-w-3xl text-center">
            <Eyebrow>Conditions we treat</Eyebrow>
            <Heading as="h2" size="md">Effective Ayurvedic treatment for chronic &amp; lifestyle diseases</Heading>
          </div>
          <div className="mt-8 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {treatedConditions.map((c) => (
              <div key={c} className="flex items-center gap-2 rounded-lg bg-plum-50/50 px-4 py-3 text-sm font-medium text-plum-800">
                <Sparkles className="h-4 w-4 text-plum-500" aria-hidden />
                {c}
              </div>
            ))}
          </div>
          <div className="mt-6 text-center">
            <Button href="/conditions" variant="outline">
              View all conditions <ArrowRight className="ml-1 h-4 w-4" aria-hidden />
            </Button>
          </div>
        </Container>
      </Section>

      {/* Treatments */}
      <Section muted>
        <Container>
          <div className="mx-auto max-w-3xl text-center">
            <Eyebrow>27+ therapies</Eyebrow>
            <Heading as="h2" size="md">Classical Ayurvedic &amp; Panchakarma treatments</Heading>
          </div>
          <Reveal stagger className="mt-10 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {services.map((s) => (
              <Link
                key={s.id}
                href={`/treatments/${s.slug}`}
                className="group cursor-pointer rounded-xl border border-ivory-300/70 bg-ivory-50 p-4 text-sm font-medium text-ink shadow-soft transition-all duration-200 hover:shadow-lift"
              >
                <span className="flex items-center justify-between gap-2">
                  {s.service_name}
                  <ArrowRight className="h-4 w-4 text-indigo-700 transition-transform group-hover:translate-x-0.5" aria-hidden />
                </span>
              </Link>
            ))}
          </Reveal>
          <div className="mt-8 text-center">
            <Button href="/treatments" variant="outline">View all treatments</Button>
          </div>
        </Container>
      </Section>

      {/* Long-form SEO content */}
      <Section>
        <Container>
          <article className="prose-ayurveda mx-auto max-w-3xl">
            <Heading as="h2" size="md">Why Shree Vishwa Mangalya is Considered Among India&apos;s Best</Heading>
            <p className="mt-4 text-ink-soft leading-relaxed">
              India is the birthplace of Ayurveda, and finding an authentic Ayurvedic clinic that practises
              genuine classical medicine — rather than commercialised &ldquo;spa Ayurveda&rdquo; — can be challenging.
              Shree Vishwa Mangalya Ayurvedic &amp; Panchakarma Clinic in Mumbai stands apart because every
              treatment is personally supervised by Dr. Naresh Padwal, who holds both BAMS and MD in Ayurveda,
              with over a decade of focused clinical experience.
            </p>
            <p className="mt-3 text-ink-soft leading-relaxed">
              Our approach is rooted in the classical texts — Charaka Samhita, Sushruta Samhita, and Ashtanga
              Hridaya. We perform all five Panchakarma procedures (Vaman, Virechan, Basti, Nasya, and
              Raktamokshana) exactly as described in these ancient treatises, adapted with modern hygiene
              standards. This is what separates a genuine Ayurvedic treatment centre from the numerous
              wellness spas that use Ayurvedic terminology without clinical substance.
            </p>
            <p className="mt-3 text-ink-soft leading-relaxed">
              Patients travel to our clinic from across Maharashtra, Gujarat, Karnataka, Goa, Rajasthan,
              and even Delhi because they recognise the difference between authentic root-cause Ayurvedic
              medicine and superficial treatments. Our 4.9-star Google rating from 60+ verified patient
              reviews reflects consistent, measurable results in conditions like chronic arthritis, back
              pain, PCOS, digestive disorders, skin diseases, and stress-related ailments.
            </p>

            <Heading as="h3" size="sm" className="mt-8">Our treatment philosophy</Heading>
            <p className="mt-3 text-ink-soft leading-relaxed">
              Before any therapy begins, we conduct a thorough Prakriti (constitution) assessment and
              Nidan Panchak (five-fold disease analysis). This determines which doshas are imbalanced,
              which dhatus (tissues) are affected, and the specific pathway (Srotas) through which the
              disease has manifested. Only then do we design your personalised treatment protocol — which
              may include Panchakarma detoxification, herbal medicines (Kashaya, Churna, Guggulu preparations),
              specific dietary guidance (Pathya-Apathya), and daily routine (Dinacharya) modifications.
            </p>
            <p className="mt-3 text-ink-soft leading-relaxed">
              This level of individualisation is what makes genuine Ayurveda so effective for chronic
              conditions where one-size-fits-all allopathic approaches often fall short. It&apos;s also why
              patients seeking the best Ayurvedic treatment in India choose clinics with qualified
              MD-Ayurveda doctors who can perform this deep clinical analysis.
            </p>
          </article>
        </Container>
      </Section>

      <AeoFaq faqs={faqs} title="Best Ayurvedic Clinic in India — Frequently Asked Questions" muted />
      <FinalCta
        title="Begin your healing journey"
        subtitle="Whether you're in Mumbai or travelling from another state, book a consultation and experience authentic Ayurveda that works."
      />
    </>
  );
}
