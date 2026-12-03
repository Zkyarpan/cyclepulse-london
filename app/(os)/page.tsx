import type { Metadata } from "next";

import { AgentWorkspace } from "@/components/agent/workspace";

export const metadata: Metadata = {
  title: { absolute: "CyclePulse Agent: live bikes, docks and journeys in London" },
  description:
    "Ask for a bike, a free dock or a ride across London. CyclePulse checks live TfL availability, ranks stations transparently and keeps backups ready.",
};

export default function AgentPage() {
  return <AgentWorkspace />;
}
