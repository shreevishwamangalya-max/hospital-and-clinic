import type { Metadata } from 'next';
import { Phone, Mail, MessageCircle, MapPin, Clock, Navigation } from 'lucide-react';
import { Container, Section } from '@/components/ui/section';
import { Heading } from '@/components/ui/heading';
import { PageHeader } from '@/components/page-header';
import { ContactForm } from '@/components/forms/contact-form';
import { siteConfig, telLink, whatsappLink } from '@/lib/site';
import { getClinicHours } from '@/lib/google-places';
import { Breadcrumbs } from '@/components/ui/breadcrumbs';

export const metadata: Metadata = {
  title: 'Contact Us',
  description:
    'Get in touch with Shree Vishwamangalya Ayurvedic & Panchakarma Clinic. Call, WhatsApp, email or visit us — we are here to help you heal.',
  keywords: ['Ayurvedic clinic contact Mumbai', 'Panchakarma clinic Girgaon address', 'Ayurveda appointment Mumbai', 'clinic WhatsApp booking'],
  alternates: { canonical: '/contact' },
};

export default async function ContactPage() {
  let hours: { day: string; time: string }[];
  try {
    hours = await getClinicHours();
  } catch {
    hours = [...siteConfig.hours];
  }
  const methods = [
    { icon: Phone, label: 'Call Us', value: siteConfig.phoneNumber, href: telLink(), external: false },
    {
      icon: MessageCircle,
      label: 'WhatsApp',
      value: 'Chat instantly',
      href: whatsappLink(),
      external: true,
    },
    { icon: Mail, label: 'Email', value: siteConfig.email, href: `mailto:${siteConfig.email}`, external: false },
  ];

  return (
    <>
      <Breadcrumbs items={[{ label: 'Contact', href: '/contact' }]} />
      <PageHeader
        eyebrow="Get in Touch"
        title="We're Here to Help You Heal"
        lead="Have a question or ready to begin? Reach out through any channel below or send us a message — we'll respond promptly."
      />

      <Section>
        <Container>
          <div className="grid gap-12 lg:grid-cols-2">
            {/* Left: info */}
            <div>
              <Heading as="h2" size="md">
                Contact Information
              </Heading>
              <div className="mt-6 grid gap-3 sm:grid-cols-2">
                {methods.map((m) => (
                  <a
                    key={m.label}
                    href={m.href}
                    {...(m.external ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
                    className="group flex items-center gap-3 rounded-2xl border border-ivory-300/70 bg-ivory-50 p-4 transition-colors hover:border-indigo-300 hover:bg-indigo-50"
                  >
                    <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-indigo-50 text-indigo-700 group-hover:bg-ivory-50">
                      <m.icon className="h-5 w-5" aria-hidden />
                    </span>
                    <span>
                      <span className="block text-xs font-medium uppercase tracking-wide text-ink-muted">
                        {m.label}
                      </span>
                      <span className="text-sm font-medium text-ink">{m.value}</span>
                    </span>
                  </a>
                ))}
              </div>

              {/* Address + hours */}
              <div className="mt-6 space-y-4 rounded-2xl border border-ivory-300/70 bg-ivory-50 p-5">
                <p className="flex items-start gap-3 text-sm text-ink-soft">
                  <MapPin className="mt-0.5 h-5 w-5 shrink-0 text-plum-600" aria-hidden />
                  {siteConfig.address}
                </p>
                <div className="border-t border-ivory-300 pt-4">
                  <p className="mb-2 flex items-center gap-2 text-sm font-medium text-ink">
                    <Clock className="h-4 w-4 text-indigo-600" aria-hidden /> Clinic Hours
                  </p>
                  {hours.map((h) => (
                    <p key={h.day} className="flex justify-between text-sm text-ink-muted">
                      <span>{h.day}</span>
                      <span>{h.time}</span>
                    </p>
                  ))}
                </div>
                <a
                  href={siteConfig.mapsDirectionsUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 text-sm font-medium text-indigo-700 hover:text-indigo-900"
                >
                  <Navigation className="h-4 w-4" aria-hidden /> Get Directions
                </a>
              </div>

              {/* Map */}
              <div className="mt-6 overflow-hidden rounded-2xl border border-ivory-300/70">
                {siteConfig.mapsEmbedUrl ? (
                  <iframe
                    src={siteConfig.mapsEmbedUrl}
                    title="Clinic location"
                    width="100%"
                    height="280"
                    style={{ border: 0 }}
                    loading="lazy"
                    referrerPolicy="no-referrer-when-downgrade"
                    allowFullScreen
                  />
                ) : (
                  <div className="flex h-[280px] items-center justify-center bg-ivory-200 text-center text-sm text-ink-muted">
                    <span className="px-6">
                      Map will appear here once the clinic location is configured.
                    </span>
                  </div>
                )}
              </div>
            </div>

            {/* Right: form */}
            <div>
              <Heading as="h2" size="md">
                Send Us a Message
              </Heading>
              <p className="mt-2 text-ink-muted">
                Fill in the form and we&apos;ll get back to you as soon as possible.
              </p>
              <div className="mt-6">
                <ContactForm />
              </div>
            </div>
          </div>
        </Container>
      </Section>
    </>
  );
}
