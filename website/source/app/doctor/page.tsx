import type { Metadata } from 'next';
import Image from 'next/image';
import { getDoctor } from '@/lib/data';
import { Container, Section } from '@/components/ui/section';
import { Heading, Eyebrow } from '@/components/ui/heading';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/card';
import { Reveal, RevealItem } from '@/components/ui/reveal';
import { FinalCta } from '@/components/home/final-cta';
import { JsonLd } from '@/components/seo/json-ld';
import { physicianJsonLd, breadcrumbJsonLd } from '@/lib/seo';
import { CheckCircle2, GraduationCap, Stethoscope } from 'lucide-react';

export const revalidate = 3600;

export const metadata: Metadata = {
  title: 'Dr. Naresh Padwal — Ayurvedic Doctor & Panchakarma Specialist in Girgaon, Mumbai',
  description:
    'Dr. Naresh Padwal (BAMS, MD Ayurveda) — experienced Ayurvedic consultant and Panchakarma specialist practising in Girgaon, South Mumbai since 2016. 4.9★ rated.',
  keywords: ['Ayurvedic doctor Girgaon', 'Panchakarma specialist Mumbai', 'Dr Naresh Padwal', 'BAMS MD Ayurveda Mumbai', 'best Ayurvedic doctor South Mumbai'],
  alternates: { canonical: '/doctor' },
};

export default async function DoctorPage() {
  const doctor = await getDoctor();

  return (
    <>
      <JsonLd
        data={[
          physicianJsonLd(),
          breadcrumbJsonLd([
            { name: 'Home', path: '/' },
            { name: 'Dr. Naresh Padwal', path: '/doctor' },
          ]),
        ]}
      />
      {/* Hero */}
      <Section className="relative overflow-hidden bg-ivory-200 pb-0">
        <div aria-hidden className="bg-sacred pointer-events-none absolute inset-0" />
        <Container className="relative">
          <div className="grid items-center gap-10 lg:grid-cols-[0.9fr_1.1fr] lg:gap-16">
            <Reveal>
              <div className="relative mx-auto aspect-[4/5] w-full max-w-sm overflow-hidden rounded-3xl shadow-lift">
                <Image
                  src={doctor.photo}
                  alt={doctor.name}
                  fill
                  priority
                  sizes="(max-width: 1024px) 100vw, 400px"
                  className="object-cover"
                />
              </div>
            </Reveal>
            <Reveal delay={0.1}>
              <Eyebrow>Meet Your Doctor</Eyebrow>
              <Heading as="h1" size="xl">
                {doctor.name}
              </Heading>
              <p className="mt-3 flex items-center gap-2 text-plum-600">
                <GraduationCap className="h-5 w-5" aria-hidden />
                <span className="font-medium">{doctor.qualifications}</span>
              </p>
              <p className="mt-5 leading-relaxed text-ink-muted">{doctor.bio}</p>
              <div className="mt-6 flex flex-wrap gap-3">
                <Badge tone="indigo">
                  <Stethoscope className="h-3.5 w-3.5" aria-hidden /> {doctor.experience_years ?? 8}+ Years
                  Experience
                </Badge>
                <Badge tone="gold">Certified Ayurvedic Physician</Badge>
              </div>
              <div className="mt-8 flex flex-wrap gap-3">
                <Button href="/appointment">Book a Consultation</Button>
                <Button href="/contact" variant="outline">
                  Contact the Clinic
                </Button>
              </div>
            </Reveal>
          </div>
        </Container>
      </Section>

      {/* Specializations */}
      <Section>
        <Container>
          <Reveal className="mx-auto max-w-2xl text-center">
            <Eyebrow>Areas of Expertise</Eyebrow>
            <Heading>Specializations</Heading>
          </Reveal>
          <Reveal stagger className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {doctor.specializations.map((s) => (
              <RevealItem key={s}>
                <div className="flex h-full items-start gap-3 rounded-2xl border border-ivory-300/70 bg-ivory-50 p-5 shadow-soft">
                  <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-indigo-600" aria-hidden />
                  <span className="font-medium text-ink-soft">{s}</span>
                </div>
              </RevealItem>
            ))}
          </Reveal>
        </Container>
      </Section>

      <FinalCta
        title="Consult with our Ayurvedic doctor"
        subtitle="Get a personalised assessment and treatment plan tailored to your unique health needs."
      />
    </>
  );
}
