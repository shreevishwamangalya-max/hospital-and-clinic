import type { Metadata } from 'next';
import { Target, Heart, Sparkles, Leaf, ShieldCheck, Award } from 'lucide-react';
import { Container, Section } from '@/components/ui/section';
import { Heading, Eyebrow, Lead } from '@/components/ui/heading';
import { PageHeader } from '@/components/page-header';
import { Reveal, RevealItem } from '@/components/ui/reveal';
import { FinalCta } from '@/components/home/final-cta';
import { Breadcrumbs } from '@/components/ui/breadcrumbs';

export const metadata: Metadata = {
  title: 'About Our Clinic',
  description:
    'Learn about Shree Vishwamangalya Ayurvedic & Panchakarma Clinic — our story, philosophy, mission and commitment to authentic, root-cause healing.',
  keywords: ['Ayurvedic clinic Girgaon', 'Panchakarma center Mumbai', 'about Shree Vishwamangalya', 'Ayurveda philosophy Mumbai'],
  alternates: { canonical: '/about' },
};

const values = [
  { icon: Leaf, title: 'Authenticity', desc: 'Classical Ayurveda practiced with genuine methods and pure medicines.' },
  { icon: Heart, title: 'Compassion', desc: 'Patient-first, judgement-free care that listens and understands.' },
  { icon: Target, title: 'Root-Cause Focus', desc: 'We treat the source of imbalance for lasting wellness, not quick fixes.' },
  { icon: ShieldCheck, title: 'Safety & Hygiene', desc: 'A clean, calming and safe environment for every therapy.' },
];

const trust = [
  { icon: Award, label: 'Qualified Physicians' },
  { icon: Leaf, label: 'Authentic Medicines' },
  { icon: Sparkles, label: 'Personalised Care' },
  { icon: ShieldCheck, label: 'Hygienic Facility' },
];

export default function AboutPage() {
  return (
    <>
      <Breadcrumbs items={[{ label: 'About', href: '/about' }]} />
      <PageHeader
        eyebrow="About Us"
        title="Rooted in Tradition, Guided by Care"
        lead="Shree Vishwamangalya is dedicated to reviving authentic Ayurvedic healing — blending ancient wisdom with a warm, modern patient experience."
      />

      {/* Story */}
      <Section>
        <Container>
          <div className="mx-auto max-w-3xl">
            <Reveal>
              <Eyebrow>Our Story</Eyebrow>
              <Heading>A sanctuary for authentic healing</Heading>
              <div className="mt-5 space-y-4 leading-relaxed text-ink-muted">
                <p>
                  Shree Vishwamangalya Ayurvedic &amp; Panchakarma Clinic was founded with a simple
                  belief: that true healing comes from restoring balance to the whole person — body,
                  mind and spirit. In a world of quick fixes, we offer a return to time-tested,
                  root-cause care.
                </p>
                <p>
                  Every patient who walks through our doors is met with patience, genuine listening
                  and a treatment plan crafted around their unique constitution. From classical
                  Panchakarma detoxification to deeply restorative therapies, our work honours the
                  ancient science of Ayurveda in its most authentic form.
                </p>
              </div>
            </Reveal>
          </div>
        </Container>
      </Section>

      {/* Philosophy / Mission */}
      <Section muted>
        <Container>
          <div className="grid gap-8 lg:grid-cols-2">
            <Reveal>
              <div className="h-full rounded-3xl bg-indigo-950 p-8 text-ivory-100">
                <Eyebrow className="text-gold-300">Our Philosophy</Eyebrow>
                <Heading className="text-ivory-50" size="md">
                  Balance is the foundation of health
                </Heading>
                <p className="mt-4 leading-relaxed text-ivory-200/85">
                  Ayurveda teaches that wellness flows from harmony between the doshas, a strong
                  digestive fire, and a calm mind. We guide each patient back to this natural
                  equilibrium through personalised therapy, nourishing diet and mindful living.
                </p>
              </div>
            </Reveal>
            <Reveal delay={0.1}>
              <div className="h-full rounded-3xl border border-ivory-300/70 bg-ivory-50 p-8">
                <Eyebrow>Our Mission</Eyebrow>
                <Heading size="md">Make authentic Ayurveda accessible</Heading>
                <p className="mt-4 leading-relaxed text-ink-muted">
                  To help our community heal naturally and live well — by offering genuine
                  Panchakarma and Ayurvedic care, educating patients about their health, and making
                  consultation and booking effortless.
                </p>
              </div>
            </Reveal>
          </div>
        </Container>
      </Section>

      {/* Values */}
      <Section>
        <Container>
          <Reveal className="mx-auto max-w-2xl text-center">
            <Eyebrow>What We Stand For</Eyebrow>
            <Heading>Our Core Values</Heading>
            <Lead className="mx-auto">The principles that shape every interaction and every treatment.</Lead>
          </Reveal>
          <Reveal stagger className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {values.map((v) => (
              <RevealItem key={v.title}>
                <div className="h-full rounded-2xl border border-ivory-300/70 bg-ivory-50 p-6 text-center shadow-soft">
                  <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-indigo-50 text-indigo-700">
                    <v.icon className="h-6 w-6" aria-hidden />
                  </div>
                  <h3 className="mt-4 font-heading text-lg font-semibold text-ink">{v.title}</h3>
                  <p className="mt-2 text-sm text-ink-muted">{v.desc}</p>
                </div>
              </RevealItem>
            ))}
          </Reveal>

          <div className="mt-12 flex flex-wrap items-center justify-center gap-3">
            {trust.map((t) => (
              <span
                key={t.label}
                className="inline-flex items-center gap-2 rounded-full bg-ivory-200 px-4 py-2 text-sm font-medium text-ink-soft"
              >
                <t.icon className="h-4 w-4 text-gold-500" aria-hidden />
                {t.label}
              </span>
            ))}
          </div>
        </Container>
      </Section>

      <FinalCta />
    </>
  );
}
