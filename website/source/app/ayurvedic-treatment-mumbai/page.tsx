import type { Metadata } from 'next';
import Link from 'next/link';
import { Star, CheckCircle2, Leaf, Heart, Droplets, Wind, Flame, Sparkles, ArrowRight, MapPin } from 'lucide-react';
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
  title: 'Ayurvedic Treatment in Mumbai — Best Ayurveda Hospital & Clinic',
  description:
    'Complete Ayurvedic treatment in Mumbai at Shree Vishwa Mangalya, Girgaon. Panchakarma, Abhyanga, Shirodhara, Basti & 27+ therapies by Dr. Naresh Padwal (BAMS, MD). 4.9★ rated Ayurvedic hospital in Mumbai.',
  keywords: [
    'Ayurvedic treatment in Mumbai',
    'Ayurvedic hospital Mumbai',
    'Ayurveda treatment Mumbai',
    'best Ayurvedic treatment in Mumbai',
    'Ayurvedic therapy Mumbai',
    'Ayurvedic medicine Mumbai',
    'Ayurvedic doctor Mumbai',
    'Ayurvedic treatment cost Mumbai',
    'Panchakarma therapy Mumbai',
    'Abhyanga treatment Mumbai',
    'Shirodhara in Mumbai',
    'Ayurveda hospital near me',
    'Ayurvedic clinic Girgaon',
    'Ayurvedic treatment South Mumbai',
  ],
  alternates: { canonical: '/ayurvedic-treatment-mumbai' },
  openGraph: {
    title: 'Ayurvedic Treatment in Mumbai — Shree Vishwa Mangalya Clinic',
    description: '27+ authentic Ayurvedic & Panchakarma therapies in Girgaon, Mumbai. Root-cause healing by MD Ayurveda specialist. 4.9★ rated.',
    url: `${siteConfig.url}/ayurvedic-treatment-mumbai`,
  },
};

const treatmentCategories = [
  {
    icon: Droplets,
    title: 'Panchakarma (Detox)',
    desc: 'The gold standard of Ayurvedic treatment — five classical purification therapies that detoxify at the cellular level.',
    therapies: ['Vaman', 'Virechan', 'Basti', 'Nasya', 'Raktamokshana'],
  },
  {
    icon: Heart,
    title: 'Snehan & Swedana (Oleation & Steam)',
    desc: 'Therapeutic oil application and medicated steam — the essential preparatory therapies that mobilise toxins before Panchakarma.',
    therapies: ['Abhyanga', 'Snehan', 'Swedana', 'Pizhichil', 'Pinda Sweda'],
  },
  {
    icon: Leaf,
    title: 'Basti Therapies (Localised Oil Pooling)',
    desc: 'Targeted oil retention over specific body areas — powerful for joint, spinal, and neurological conditions.',
    therapies: ['Kati Basti', 'Janu Basti', 'Manya Basti', 'Hridaya Basti', 'Prushta Basti'],
  },
  {
    icon: Wind,
    title: 'Head & Sensory Therapies',
    desc: 'Specialised treatments for the head, eyes, ears, and nose — addressing migraine, stress, sinus, and neurological issues.',
    therapies: ['Shirodhara', 'Nasya', 'Netratarpan', 'Karnapuran', 'Gandush'],
  },
  {
    icon: Flame,
    title: 'Special & Surgical-Para Procedures',
    desc: 'Advanced Ayurvedic procedures for stubborn conditions that require targeted intervention.',
    therapies: ['Agni Karma', 'Raktamokshana', 'Dry Cupping', 'Dhoopan', 'Bandha'],
  },
];

const benefits = [
  'Treats the root cause, not just symptoms',
  'No harmful side effects — natural medicines only',
  'Personalised to your body constitution (Prakriti)',
  'Effective for chronic conditions where modern medicine plateaus',
  'Strengthens immunity and prevents disease recurrence',
  'Improves overall quality of life — energy, sleep, digestion',
  'Complementary to modern medicine when needed',
  'Includes diet & lifestyle guidance for lasting results',
];

const faqs: QA[] = [
  {
    question: 'What Ayurvedic treatments are available in Mumbai?',
    answer:
      'At Shree Vishwa Mangalya in Girgaon, Mumbai, we offer 27+ Ayurvedic treatments including all five Panchakarma therapies (Vaman, Virechan, Basti, Nasya, Raktamokshana), Abhyanga, Shirodhara, various Basti therapies (Kati, Janu, Manya, Hridaya), Pinda Sweda, Pizhichil, Agni Karma, Dry Cupping, and more. Each treatment is personalised after a detailed consultation.',
  },
  {
    question: 'Which is the best Ayurvedic hospital in Mumbai?',
    answer:
      'Shree Vishwa Mangalya Ayurvedic & Panchakarma Clinic in Girgaon is among Mumbai\'s top-rated Ayurvedic centres with a 4.9-star Google rating. Led by Dr. Naresh Padwal (BAMS, MD Ayurveda), we offer authentic classical treatments — not diluted spa versions. Patients choose us for genuine root-cause healing with measurable results.',
  },
  {
    question: 'How much does Ayurvedic treatment cost in Mumbai?',
    answer:
      'At our clinic, individual Ayurvedic therapy sessions cost ₹800–₹2,500 depending on the treatment. Complete Panchakarma courses range from ₹8,000–₹25,000 based on duration and therapies included. Initial consultation is ₹300–₹500. We provide transparent pricing after assessing your condition — no hidden charges.',
  },
  {
    question: 'Is Ayurvedic treatment safe? Are there side effects?',
    answer:
      'Authentic Ayurvedic treatment performed by a qualified doctor is extremely safe with no harmful side effects. All medicines are natural (herbal, mineral-based as per classical formulations). Some detox therapies may cause temporary mild symptoms (tiredness, loose stools) as toxins leave the body — this is normal and expected.',
  },
  {
    question: 'How long does Ayurvedic treatment take to show results?',
    answer:
      'Results depend on the condition. Acute issues may improve within 3–7 days. Chronic conditions typically need 2–6 weeks of treatment for significant improvement, with full Panchakarma courses showing best results in 14–21 days. Dr. Padwal will give you a realistic timeline during consultation.',
  },
  {
    question: 'Can Ayurvedic treatment be taken alongside allopathic medicine?',
    answer:
      'Yes, in most cases Ayurvedic treatment can safely complement allopathic medicine. Dr. Padwal will review your current medications during consultation and design a plan that works alongside them. Many patients gradually reduce dependency on allopathic medicines as Ayurvedic treatment shows results — always under medical guidance.',
  },
  {
    question: 'Do I need to follow a special diet during treatment?',
    answer:
      'Yes, dietary guidance (Pathya-Apathya) is an integral part of Ayurvedic treatment. Dr. Padwal provides personalised dietary recommendations based on your condition and constitution. This isn\'t restrictive — it\'s about eating foods that support healing. Dietary compliance significantly accelerates results.',
  },
  {
    question: 'Where is the best Ayurvedic clinic in Mumbai located?',
    answer:
      'Our clinic is located at Chittapavan Brahman Sangh, Nikadwari Lane, S. V. Sovani Path, Girgaon, Mumbai 400004. It\'s a 5-minute walk from Charni Road station and easily accessible from across South Mumbai. We serve patients from Girgaon, Charni Road, Grant Road, Marine Lines, Opera House, and beyond.',
  },
];

export default async function AyurvedicTreatmentMumbaiPage() {
  const services = (await getServices()).slice(0, 12);
  const rating = await getClinicRating();

  return (
    <>
      <JsonLd data={[localAreaJsonLd('Mumbai', rating), speakableJsonLd(['h1', '.speakable'])]} />
      <Breadcrumbs items={[{ label: 'Ayurvedic Treatment in Mumbai', href: '/ayurvedic-treatment-mumbai' }]} />

      {/* Hero */}
      <section className="relative overflow-hidden border-b border-ivory-300/60 bg-ivory-200">
        <div aria-hidden className="bg-sacred pointer-events-none absolute inset-0" />
        <Container className="relative py-14 text-center sm:py-20">
          <Eyebrow>27+ Authentic Therapies</Eyebrow>
          <Heading as="h1" size="xl">
            Ayurvedic Treatment in Mumbai
          </Heading>
          <p className="speakable mx-auto mt-4 max-w-2xl text-base leading-relaxed text-ink-muted sm:text-lg">
            Complete Ayurvedic and Panchakarma treatment at Shree Vishwa Mangalya, Girgaon.
            Classical therapies personalised by Dr. Naresh Padwal (BAMS, MD Ayurveda) for chronic
            pain, arthritis, PCOS, stress, and lifestyle diseases. 4.9★ rated.
          </p>
          <div className="mt-8 flex flex-wrap justify-center gap-3">
            <Button href="/appointment" size="lg">Book Treatment</Button>
            <Button href="/treatments" variant="outline" size="lg">All 27+ Therapies</Button>
          </div>
          <div className="mt-6 flex flex-wrap justify-center gap-4 text-sm text-ink-muted">
            <span className="inline-flex items-center gap-1"><Star className="h-4 w-4 text-gold-400" aria-hidden /> 4.9★ (60+ reviews)</span>
            <span className="inline-flex items-center gap-1"><MapPin className="h-4 w-4 text-indigo-600" aria-hidden /> Girgaon, South Mumbai</span>
          </div>
        </Container>
      </section>

      {/* Treatment Categories */}
      <Section>
        <Container>
          <div className="mx-auto max-w-3xl text-center">
            <Eyebrow>Complete treatment range</Eyebrow>
            <Heading as="h2" size="md">
              Ayurvedic treatments available at our Mumbai clinic
            </Heading>
            <p className="mt-3 text-ink-muted">Every therapy performed the authentic, classical way — not diluted spa versions.</p>
          </div>
          <div className="mt-10 space-y-5">
            {treatmentCategories.map((cat) => (
              <Reveal key={cat.title}>
                <div className="rounded-2xl border border-ivory-300/70 bg-ivory-50 p-6 shadow-soft">
                  <div className="flex items-start gap-4">
                    <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-plum-50 text-plum-600">
                      <cat.icon className="h-5 w-5" aria-hidden />
                    </span>
                    <div className="flex-1">
                      <h3 className="font-heading text-lg font-semibold text-ink">{cat.title}</h3>
                      <p className="mt-1 text-sm text-ink-muted">{cat.desc}</p>
                      <div className="mt-3 flex flex-wrap gap-2">
                        {cat.therapies.map((t) => (
                          <span key={t} className="rounded-full bg-indigo-50 px-3 py-1 text-xs font-medium text-indigo-700">{t}</span>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>
              </Reveal>
            ))}
          </div>
          <div className="mt-8 text-center">
            <Button href="/treatments" variant="outline">
              View all treatments with details <ArrowRight className="ml-1 h-4 w-4" aria-hidden />
            </Button>
          </div>
        </Container>
      </Section>

      {/* Benefits */}
      <Section muted>
        <Container>
          <div className="mx-auto max-w-3xl">
            <div className="text-center">
              <Eyebrow>Why Ayurveda works</Eyebrow>
              <Heading as="h2" size="md">Benefits of Ayurvedic treatment</Heading>
            </div>
            <div className="mt-8 grid gap-3 sm:grid-cols-2">
              {benefits.map((b) => (
                <div key={b} className="flex items-start gap-3 rounded-xl border border-ivory-300/50 bg-ivory-50 p-4">
                  <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-indigo-600" aria-hidden />
                  <span className="text-sm text-ink-soft">{b}</span>
                </div>
              ))}
            </div>
          </div>
        </Container>
      </Section>

      {/* Popular treatments grid */}
      <Section>
        <Container>
          <div className="mx-auto max-w-3xl text-center">
            <Eyebrow>Most popular</Eyebrow>
            <Heading as="h2" size="md">Popular Ayurvedic treatments in our Mumbai clinic</Heading>
          </div>
          <Reveal stagger className="mt-10 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {services.map((s) => (
              <Link
                key={s.id}
                href={`/treatments/${s.slug}`}
                className="group cursor-pointer rounded-xl border border-ivory-300/70 bg-ivory-50 p-4 shadow-soft transition-all duration-200 hover:shadow-lift"
              >
                <span className="flex items-center justify-between gap-2 text-sm font-medium text-ink">
                  {s.service_name}
                  <ArrowRight className="h-4 w-4 text-indigo-700 transition-transform group-hover:translate-x-0.5" aria-hidden />
                </span>
                {s.short_desc && <p className="mt-1.5 text-xs text-ink-muted line-clamp-2">{s.short_desc}</p>}
              </Link>
            ))}
          </Reveal>
        </Container>
      </Section>

      {/* Areas served */}
      <Section muted>
        <Container>
          <div className="mx-auto max-w-3xl text-center">
            <Eyebrow>Conveniently located</Eyebrow>
            <Heading as="h2" size="md">Ayurvedic treatment for patients across Mumbai</Heading>
            <p className="mt-3 text-sm text-ink-muted">
              Our Girgaon clinic serves patients from all over Mumbai. 5-minute walk from Charni Road station.
            </p>
            <div className="mt-6 flex flex-wrap justify-center gap-2">
              {locations.map((l) => (
                <Link
                  key={l.slug}
                  href={`/locations/${l.slug}`}
                  className="inline-flex cursor-pointer items-center gap-1 rounded-full border border-indigo-100 bg-ivory-50 px-3 py-1.5 text-xs font-medium text-indigo-700 transition-colors hover:bg-indigo-50"
                >
                  <MapPin className="h-3 w-3" aria-hidden /> {l.area}
                </Link>
              ))}
            </div>
          </div>
        </Container>
      </Section>

      {/* Long-form SEO content */}
      <Section>
        <Container>
          <article className="prose-ayurveda mx-auto max-w-3xl">
            <Heading as="h2" size="md">Ayurvedic Treatment in Mumbai — A Complete Guide</Heading>
            <p className="mt-4 text-ink-soft leading-relaxed">
              Mumbai offers numerous options for Ayurvedic treatment, but finding an authentic centre
              that practises genuine classical Ayurveda — as opposed to spa-style relaxation therapy —
              requires knowing what to look for. At Shree Vishwa Mangalya in Girgaon, South Mumbai,
              every treatment protocol is designed by Dr. Naresh Padwal (BAMS, MD Ayurveda), ensuring
              clinical authenticity backed by a decade of hands-on experience.
            </p>

            <Heading as="h3" size="sm" className="mt-8">What authentic Ayurvedic treatment involves</Heading>
            <p className="mt-3 text-ink-soft leading-relaxed">
              Genuine Ayurvedic treatment begins with a detailed consultation — Prakriti assessment
              (your birth constitution), Vikriti analysis (current imbalance), pulse diagnosis (Nadi
              Pariksha), and understanding your medical history, lifestyle, and dietary patterns. Based
              on this, a personalised treatment plan is created that may include Panchakarma therapies,
              internal medicines (Kashaya, Churna, Vati, Guggulu preparations), external applications
              (Lepa, Taila), and specific dietary-lifestyle modifications.
            </p>

            <Heading as="h3" size="sm" className="mt-8">Conditions treated with Ayurveda in Mumbai</Heading>
            <p className="mt-3 text-ink-soft leading-relaxed">
              Our Mumbai clinic specialises in treating chronic and lifestyle diseases where Ayurveda
              excels: arthritis and joint disorders, chronic back pain and sciatica, PCOS and hormonal
              imbalances, digestive disorders (IBS, chronic acidity, bloating), skin diseases (eczema,
              psoriasis), stress and anxiety, migraine, obesity, infertility, and autoimmune conditions.
              These are areas where the root-cause approach of Ayurveda delivers results that purely
              symptomatic treatment cannot achieve.
            </p>

            <Heading as="h3" size="sm" className="mt-8">Why choose our Mumbai Ayurvedic clinic</Heading>
            <p className="mt-3 text-ink-soft leading-relaxed">
              What sets Shree Vishwa Mangalya apart from other Ayurvedic clinics in Mumbai is the
              combination of clinical depth, authentic procedures, and patient-first approach. Dr. Padwal
              personally supervises every Panchakarma procedure. We use quality medicines from reputed
              pharmacies. Our treatment rooms maintain modern hygiene standards while preserving the
              traditional therapeutic environment. And our 4.9-star rating from 60+ patients reflects
              consistent, measurable outcomes — not just a pleasant experience.
            </p>
          </article>
        </Container>
      </Section>

      <AeoFaq faqs={faqs} title="Ayurvedic Treatment in Mumbai — FAQs" muted />
      <FinalCta
        title="Start your Ayurvedic treatment today"
        subtitle="Book a consultation with Dr. Naresh Padwal. We'll assess your condition, explain the right therapies, and give you a clear treatment plan."
      />
    </>
  );
}
