import type { Metadata } from "next";

import { JourneyPlanner } from "@/components/agent/journey-planner";
import { PageFrame } from "@/components/agent/page-frame";

export const metadata: Metadata = {
  title: "Journey planner",
  description: "Pick a start and destination; CyclePulse ranks live pickup and return stations with backups at each end.",
};

export default function JourneyPage() {
  return (
    <PageFrame title="Journey planner" description="Live pickup and return stations, with backups at each end">
      <JourneyPlanner />
    </PageFrame>
  );
}
