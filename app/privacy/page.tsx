import type { Metadata } from "next";
import { pageMetadata } from "@/lib/site-metadata";
import InformationPage from "../components/InformationPage";

export const metadata: Metadata = pageMetadata({
  title: "Privacy policy",
  description: "Information about data, browser storage, analytics, contact inquiries and advertising on Reymart Militante’s portfolio.",
  path: "/privacy",
});

export default function PrivacyPage() {
  return (
    <InformationPage>
      <article className="max-w-3xl space-y-6 leading-relaxed">
        <h1 className="text-4xl font-bold tracking-tight">Privacy policy</h1>
        <p>This notice explains how this personal portfolio and technical blog handles information when you browse or contact Reymart Militante.</p>
        <section className="space-y-3">
          <h2 className="text-2xl font-semibold">Website visits and preferences</h2>
          <p>The site is hosted on Vercel. Hosting may involve processing request details such as IP addresses, browser information and logs to deliver and maintain the website. Earlier versions may have stored a theme preference locally. The current site uses light mode and no longer reads or writes a theme preference. The site includes Vercel Web Analytics and Speed Insights to understand page visits and real-world loading performance; these services handle page and device information. Vercel documents that Web Analytics uses a request hash and discards visitor sessions after 24 hours, while Speed Insights uses a daily-rotating device hash. These tools can measure usage without third-party tracking cookies.</p>
          <p>Read more about <a className="underline" href="https://vercel.com/docs/analytics/privacy-policy">Web Analytics</a>, <a className="underline" href="https://vercel.com/docs/speed-insights/privacy-policy">Speed Insights</a> and <a className="underline" href="https://vercel.com/legal/privacy-notice">Vercel privacy practices</a>.</p>
        </section>
        <section className="space-y-3">
          <h2 className="text-2xl font-semibold">Contact information</h2>
          <p>When you submit the contact form, your name, email address, optional company name and message are sent to the site server, then to EmailJS for delivery to Reymart Militante’s mailbox. This information is used to receive and respond to your inquiry. Please do not include passwords, payment information or confidential third-party data. Email delivery and mailbox services may retain copies according to their settings and policies. See the <a className="underline" href="https://www.emailjs.com/legal/privacy-policy/">EmailJS privacy policy</a>.</p>
        </section>
        <section className="space-y-3">
          <h2 className="text-2xl font-semibold">Advertising</h2>
          <p>The site has a Google AdSense seller verification file. The site code does not currently load Google ad tags. If Google advertising is enabled in the future, this notice will apply to advertising data as well: Google and other advertising providers may read or set cookies or use web beacons, IP addresses and similar identifiers to deliver and measure ads. Google may use advertising cookies to serve ads based on visits to this or other websites. Any required consent choices will be provided before relevant advertising is enabled.</p>
          <p>See <a className="underline" href="https://policies.google.com/technologies/partner-sites">how Google uses information from partner sites and apps</a> and manage Google personalized advertising at <a className="underline" href="https://myadcenter.google.com/">My Ad Center</a>. Browser storage and cookie controls are also available in your browser settings. Clearly labeled sponsor links may take you to separate websites with their own policies.</p>
        </section>
        <section className="space-y-3">
          <h2 className="text-2xl font-semibold">Questions and requests</h2>
          <p>For questions about this notice or requests concerning information you sent to the site, email <a className="underline break-all" href="mailto:martmorbos@gmail.com">martmorbos@gmail.com</a>. This notice may be updated when the website or its data practices change.</p>
        </section>
      </article>
    </InformationPage>
  );
}
