import type { Metadata } from 'next';
import Link from 'next/link';
import { Star, CheckCircle2, Award, Leaf, MapPin, ArrowRight } from 'lucide-react';
import { getServices } from '@/lib/data';
import { Container, Section } from '@/components/ui/section';
import { Heading, Eyebrow } from '@/components/ui/heading';
import { Button } from '@/components/ui/button';
import { Reveal } from '@/components/ui/reveal';
import { Breadcrumbs } from '@/components/ui/breadcrumbs';
import { AeoFaq, type QA } from '@/components/seo/aeo-faq';
import { FinalCta } from '@/components/home/final-cta';
import { JsonLd } from '@/components/seo/json-ld';
import { localAreaJsonLd, speakableJsonLd } from '@/lib/seo';
import { getClinicRating } from '@/lib/google-places';
import { siteConfig } from '@/lib/site';
import { locations } from '@/content/locations';

export const revalidate = 86400;

export const metadata: Metadata = {
  title: 'Best Ayurvedic Clinic in Mumbai — Authentic Panchakarma & Ayurveda',
  description:
    'Looking for the best Ayurvedic clinic in Mumbai? Shree Vishwa Mangalya in Girgaon offers authentic Panchakarma & classical Ayurveda by Dr. Naresh Padwal (BAMS, MD). 4.9★ from 60+ patients. Book today.',
  keywords: [
    'best Ayurvedic clinic in Mumbai',
    'best Ayurvedic doctor Mumbai',
    'top Panchakarma centre Mumbai',
    'authentic Ayurveda Mumbai',
    'Ayurvedic clinic South Mumbai',
  ],
  alternates: { canonical: '/best-ayurvedic-clinic-mumbai' },
};

const reasons = [
  { icon: Award, title: 'Qualified, experienced doctor', desc: 'Every treatment is led and supervised by Dr. Naresh Padwal (BAMS, MD Ayurveda), practising since 2016.' },
  { icon: Leaf, title: 'Authentic, classical therapies', desc: 'Genuine Panchakarma performed the traditional way with pure, quality medicines — not diluted spa versions.' },
  { icon: Star, title: '4.9★ rated by 60+ patients', desc: 'Consistently high Google ratings reflecting real, lasting results and compassionate care.' },
  { icon: CheckCircle2, title: 'Root-cause approach', desc: 'We assess your unique constitution (Prakriti) and treat the source of imbalance — not just symptoms.' },
];

const faqs: QA[] = [
  {
    question: 'Which is the best Ayurvedic clinic in Mumbai?',
    answer:
      'Shree Vishwa Mangalya Ayurvedic & Panchakarma Clinic in Girgaon, South Mumbai is among the most trusted, with a 4.9-star rating from 60+ patients. Led by Dr. Naresh Padwal (BAMS, MD Ayurveda), it offers authentic, classical Panchakarma and personalised, root-cause treatment for chronic and lifestyle conditions.',
  },
  {
    question: 'What makes an Ayurvedic clinic genuinely good?',
    answer:
      'A genuinely good Ayurvedic clinic has a qualified BAMS/MD doctor supervising treatment, uses authentic classical therapies and quality medicines, personalises plans to your constitution, maintains strict hygiene, and focuses on root-cause healing rather than quick symptomatic relief.',
  },
  {
    question: 'How much does Ayurvedic treatment cost in Mumbai?',
    answer:
      'At our clinic, individual therapy sessions range from ₹800 to ₹2,500, and complete Panchakarma courses from ₹8,000 to ₹25,000 depending on your plan. Exact pricing is shared after your initial consultation and constitution assessment.',
  },
  {
    question: 'Do you treat patients from across Mumbai?',
    answer:
      'Yes. Our Girgaon clinic serves patients from across South Mumbai including Charni Road, Grant Road, Marine Lines, Opera House and beyond. Book online, on WhatsApp, or call ' + siteConfig.phoneNumber + '.',
  },
];

export default async function BestClinicPage() {
  const services = (await getServices()).slice(0, 8);
  const rating = await getClinicRating();

  return (
    <>
      <JsonLd data={[localAreaJsonLd('Mumbai', rating), speakableJsonLd(['h1', '.speakable'])]} />
      <Breadcrumbs items={[{ label: 'Best Ayurvedic Clinic in Mumbai', href: '/best-ayurvedic-clinic-mumbai' }]} />

      <section className="relative overflow-hidden border-b border-ivory-300/60 bg-ivory-200">
        <div aria-hidden className="bg-sacred pointer-events-none absolute inset-0" />
        <Container className="relative py-14 text-center sm:py-20">
          <Eyebrow>Trusted in South Mumbai</Eyebrow>
          <Heading as="h1" size="xl">
            The Best Ayurvedic Clinic in Mumbai
          </Heading>
          <p className="speakable mx-auto mt-4 max-w-2xl text-base leading-relaxed text-ink-muted sm:text-lg">
            Authentic Panchakarma and classical Ayurveda in Girgaon, led by Dr. Naresh Padwal
            (BAMS, MD). Rated 4.9★ by 60+ patients for real, lasting results.
          </p>
          <div className="mt-8 flex flex-wrap justify-center gap-3">
            <Button href="/appointment" size="lg">Book a Consultation</Button>
            <Button href="/doctor" variant="outline" size="lg">Meet the Doctor</Button>
          </div>
        </Container>
      </section>

      <Section>
        <Container>
          <div className="mx-auto max-w-3xl text-center">
            <Eyebrow>Why patients rate us highly</Eyebrow>
            <Heading as="h2" size="md">What makes us one of Mumbai&apos;s most trusted clinics</Heading>
          </div>
          <div className="mt-10 grid gap-5 sm:grid-cols-2">
            {reasons.map((r) => (
              <div key={r.title} className="flex gap-4 rounded-2xl border border-ivory-300/70 bg-ivory-50 p-6 shadow-soft">
                <span className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-indigo-50 text-indigo-700">
                  <r.icon className="h-5 w-5" aria-hidden />
                </span>
                <div>
                  <h3 className="font-heading text-lg font-semibold text-ink">{r.title}</h3>
                  <p className="mt-1 text-sm leading-relaxed text-ink-muted">{r.desc}</p>
                </div>
              </div>
            ))}
          </div>
        </Container>
      </Section>

      <Section muted>
        <Container>
          <div className="mx-auto max-w-3xl text-center">
            <Eyebrow>Our treatments</Eyebrow>
            <Heading as="h2" size="md">Authentic therapies, personalised to you</Heading>
          </div>
          <Reveal stagger className="mt-10 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {services.map((s) => (
              <Link
                key={s.id}
                href={`/treatments/${s.slug}`}
                className="group rounded-xl border border-ivory-300/70 bg-ivory-50 p-4 text-sm font-medium text-ink shadow-soft transition-all duration-200 hover:shadow-lift"
              >
                <span className="flex items-center justify-between gap-2">
                  {s.service_name}
                  <ArrowRight className="h-4 w-4 text-indigo-700 transition-transform group-hover:translate-x-0.5" aria-hidden />
                </span>
              </Link>
            ))}
          </Reveal>
          <div className="mt-8 text-center">
            <Button href="/treatments" variant="outline">View all 27+ treatments</Button>
          </div>
        </Container>
      </Section>

      <Section>
        <Container>
          <div className="mx-auto max-w-3xl text-center">
            <Eyebrow>Across South Mumbai</Eyebrow>
            <Heading as="h2" size="md">Serving patients near you</Heading>
            <div className="mt-6 flex flex-wrap justify-center gap-2">
              {locations.map((l) => (
                <Link
                  key={l.slug}
                  href={`/locations/${l.slug}`}
                  className="inline-flex items-center gap-1 rounded-full border border-indigo-100 bg-ivory-50 px-3 py-1.5 text-xs font-medium text-indigo-700 transition-colors hover:bg-indigo-50"
                >
                  <MapPin className="h-3 w-3" aria-hidden /> {l.area}
                </Link>
              ))}
            </div>
          </div>
        </Container>
      </Section>

      <AeoFaq faqs={faqs} title="Best Ayurvedic Clinic in Mumbai — FAQs" muted />
      <FinalCta />
    </>
  );
}
