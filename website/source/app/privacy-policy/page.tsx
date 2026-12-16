import type { Metadata } from 'next';
import { Container, Section } from '@/components/ui/section';
import { PageHeader } from '@/components/page-header';
import { siteConfig } from '@/lib/site';

export const metadata: Metadata = {
  title: 'Privacy Policy',
  description: `Privacy policy for ${siteConfig.shortName}. Learn how we collect, use, and protect your personal and health information.`,
  alternates: { canonical: '/privacy-policy' },
  robots: { index: true, follow: true },
};

export default function PrivacyPolicyPage() {
  return (
    <>
      <PageHeader title="Privacy Policy" lead="Your privacy and data security matter to us." />
      <Section>
        <Container className="prose prose-indigo mx-auto max-w-3xl">
          <p className="text-sm text-ink-muted">Last updated: 24 June 2026</p>

          <h2>1. Information We Collect</h2>
          <p>When you book an appointment or submit a contact inquiry, we collect:</p>
          <ul>
            <li>Name, phone number, and email address</li>
            <li>Health concerns or symptoms you describe</li>
            <li>Preferred appointment date and service</li>
          </ul>

          <h2>2. How We Use Your Information</h2>
          <ul>
            <li>To schedule and confirm appointments</li>
            <li>To contact you regarding your consultation</li>
            <li>To provide personalised Ayurvedic treatment recommendations</li>
            <li>To send appointment reminders (with your consent)</li>
          </ul>

          <h2>3. Data Storage & Security</h2>
          <p>
            Your data is stored securely using encrypted cloud services (Firebase by Google). We
            implement rate limiting, CAPTCHA verification, and HTTPS encryption to protect your
            submissions.
          </p>

          <h2>4. Health Information</h2>
          <p>
            Any health information you share is used solely for treatment planning purposes. We do
            not sell, trade, or share your health data with third parties. Your health records are
            treated with the same confidentiality as in-clinic consultations.
          </p>

          <h2>5. Third-Party Services</h2>
          <p>We use the following services that may process data:</p>
          <ul>
            <li><strong>Google Maps</strong> — for clinic location display</li>
            <li><strong>Vercel Analytics</strong> — anonymised website usage statistics</li>
            <li><strong>Resend</strong> — for sending appointment confirmation emails</li>
          </ul>

          <h2>6. Cookies</h2>
          <p>
            We use essential cookies only for admin authentication. No tracking or advertising
            cookies are used on this website.
          </p>

          <h2>7. Your Rights</h2>
          <p>You have the right to:</p>
          <ul>
            <li>Request access to your personal data</li>
            <li>Request deletion of your data</li>
            <li>Withdraw consent for communications</li>
          </ul>

          <h2>8. Contact</h2>
          <p>
            For privacy-related inquiries, contact us at{' '}
            <a href={`mailto:${siteConfig.email}`}>{siteConfig.email}</a> or call{' '}
            <a href={`tel:${siteConfig.phoneNumber.replace(/\s+/g, '')}`}>{siteConfig.phoneNumber}</a>.
          </p>
        </Container>
      </Section>
    </>
  );
}
