import type { Metadata } from 'next';
import { Container, Section } from '@/components/ui/section';
import { PageHeader } from '@/components/page-header';
import { siteConfig } from '@/lib/site';

export const metadata: Metadata = {
  title: 'Terms of Service',
  description: `Terms and conditions for using the ${siteConfig.shortName} website and booking services.`,
  alternates: { canonical: '/terms' },
  robots: { index: true, follow: true },
};

export default function TermsPage() {
  return (
    <>
      <PageHeader title="Terms of Service" lead="Terms governing use of this website and our clinic services." />
      <Section>
        <Container className="prose prose-indigo mx-auto max-w-3xl">
          <p className="text-sm text-ink-muted">Last updated: 24 June 2026</p>

          <h2>1. Medical Disclaimer</h2>
          <p>
            The content on this website is for informational purposes only and does not constitute
            medical advice. Ayurvedic treatments described on this site should be undertaken only
            after consultation with a qualified practitioner. Individual results may vary.
          </p>

          <h2>2. Appointments</h2>
          <ul>
            <li>Online booking is a request — confirmation is subject to availability.</li>
            <li>Please arrive 10 minutes before your scheduled appointment time.</li>
            <li>Cancellations should be made at least 4 hours in advance.</li>
          </ul>

          <h2>3. Treatment Consent</h2>
          <p>
            All Panchakarma and Ayurvedic treatments require in-person consultation and consent
            before commencement. The doctor will assess your Prakriti (constitution) and current
            health status before prescribing any treatment protocol.
          </p>

          <h2>4. Intellectual Property</h2>
          <p>
            All content on this website — including text, images, design, and branding — is the
            property of {siteConfig.name} and may not be reproduced without written permission.
          </p>

          <h2>5. Limitation of Liability</h2>
          <p>
            While we strive to provide accurate and up-to-date information, we make no warranties
            regarding the completeness or accuracy of content. The clinic is not liable for
            decisions made based solely on website content without in-person consultation.
          </p>

          <h2>6. Governing Law</h2>
          <p>
            These terms are governed by the laws of India, with jurisdiction in the courts of
            Mumbai, Maharashtra.
          </p>

          <h2>7. Contact</h2>
          <p>
            Questions about these terms? Contact us at{' '}
            <a href={`mailto:${siteConfig.email}`}>{siteConfig.email}</a>.
          </p>
        </Container>
      </Section>
    </>
  );
}
