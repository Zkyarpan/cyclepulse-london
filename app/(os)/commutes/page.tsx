import type { Metadata } from "next";

import { CommutesView } from "@/components/agent/commutes-view";
import { PageFrame } from "@/components/agent/page-frame";

export const metadata: Metadata = { title: "Saved commutes", description: "Journeys saved in this browser, checked against live TfL availability on request." };

export default function CommutesPage() {
  return (
    <PageFrame title="Saved commutes" description="Stored in this browser only">
      <CommutesView />
    </PageFrame>
  );
}
