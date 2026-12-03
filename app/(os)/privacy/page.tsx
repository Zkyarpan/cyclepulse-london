import type { Metadata } from "next";

import { DataCredits } from "@/components/os/data-credits";

export const metadata: Metadata = {
  title: "Privacy",
  description: "How CyclePulse handles your data: no accounts, no tracking, location stays on your device, preferences stay in your browser.",
};

const SECTIONS = [
  {
    title: "No accounts, no tracking",
    body: "CyclePulse has no sign-in, sets no advertising or analytics cookies, and includes no third-party trackers.",
  },
  {
    title: "Your location",
    body: "When you ask for something near you (in the agent, the journey planner or Explore’s “Near me”), your browser asks for permission. Your position is read once per request (not tracked), used only on your device to rank nearby stations and work out straight-line distances, and never sent to our server, the map provider or anyone else, or stored. Journeys that start from your location can’t be saved as commutes.",
  },
  {
    title: "What you type",
    body: "The agent is rules-based and runs in your browser; no language model or third-party AI service receives your messages. When a request names a place (such as “London Bridge”), that place name is sent to our server, which looks it up with TfL’s public stop and station search. Conversations and the activity log live in memory for the current tab and are gone when you close or reload it.",
  },
  {
    title: "Saved on this device",
    body: "Your theme, panel layout, agent preferences and any commutes you save are kept in this browser’s local storage. They are never uploaded. You can delete preferences and commutes in Settings, or clear the site’s data in your browser.",
  },
  {
    title: "Live data requests",
    body: "Bike availability and place lookups are requested from Transport for London by our server, not your browser, so TfL does not receive your IP address from CyclePulse.",
  },
  {
    title: "Map tiles",
    body: "The maps’ background tiles are loaded by your browser from OpenFreeMap, which uses OpenStreetMap data. Like any web request, this shares your IP address and the map area you are viewing with that service. It sets no cookies and needs no account.",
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
      <DataCredits className="mt-12" />
    </div>
  );
}
