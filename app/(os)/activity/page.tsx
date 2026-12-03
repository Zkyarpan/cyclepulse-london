import type { Metadata } from "next";

import { ActivityView } from "@/components/agent/activity-view";
import { PageFrame } from "@/components/agent/page-frame";

export const metadata: Metadata = { title: "System activity", description: "Every tool call CyclePulse Agent made in this session, with timings, retries and errors." };

export default function ActivityPage() {
  return (
    <PageFrame title="System activity" description="Real tool calls from this session, newest first">
      <ActivityView />
    </PageFrame>
  );
}
