import type { Metadata } from "next";

import { PageFrame } from "@/components/agent/page-frame";
import { SettingsView } from "@/components/os/settings-view";

export const metadata: Metadata = { title: "Settings", description: "Appearance, agent preferences, recommendation weights and local data." };

export default function SettingsPage() {
  return (
    <PageFrame title="Settings" description="Everything here stays in this browser">
      <SettingsView />
    </PageFrame>
  );
}
