import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Privacy",
  description: "How CyclePulse handles your data: no accounts, no tracking, location stays on your device.",
};

const SECTIONS = [
  {
    title: "No accounts, no tracking",
    body: "CyclePulse has no sign-in, sets no advertising or analytics cookies, and includes no third-party trackers.",
  },
  {
    title: "Your location",
    body: "If you choose “Near me”, your browser asks for permission. Your position is read once (not tracked), used only on your device to sort nearby stations and work out straight-line distances, and never sent to our server, the map provider or anyone else, or stored.",
  },
  {
    title: "Live data requests",
    body: "Bike availability is requested from Transport for London by our server, not your browser, so TfL does not receive your IP address from CyclePulse.",
  },
  {
    title: "Map tiles",
    body: "The Explore map’s background tiles are loaded by your browser from OpenFreeMap, which uses OpenStreetMap data. Like any web request, this shares your IP address and the map area you are viewing with that service. It sets no cookies and needs no account.",
  },
  {
    title: "Hosting",
    body: "Like any website, our hosting provider may keep short-lived technical logs (such as IP address and requested page) to operate and secure the service.",
  },
  {
    title: "Independent project",
    body: "CyclePulse is not affiliated with or endorsed by Transport for London. For questions about cycle hire accounts or payments, contact TfL directly.",
  },
];

export default function PrivacyPage() {
  return (
    <div className="container-page max-w-3xl py-16 sm:py-24">
      <p className="eyebrow text-green-ink">Privacy</p>
      <h1 className="mt-3 text-h1 text-ink">Your data stays yours.</h1>
      <p className="mt-4 text-lead text-n-600">A short, plain-English summary of what CyclePulse does and doesn’t do.</p>
      <div className="mt-12 flex flex-col divide-y divide-n-200 border-y border-n-200">
        {SECTIONS.map((s) => (
          <section key={s.title} className="grid gap-2 py-6 sm:grid-cols-[14rem_1fr] sm:gap-8">
            <h2 className="text-ui font-semibold text-ink">{s.title}</h2>
            <p className="text-body text-n-600">{s.body}</p>
          </section>
        ))}
      </div>
    </div>
  );
}
