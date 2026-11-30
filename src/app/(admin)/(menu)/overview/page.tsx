"use client";

import NeedsAttention from "@/components/overview/NeedsAttention";
import Launchpad from "@/components/overview/Launchpad";
import WorkflowGuide from "@/components/workflow/WorkflowGuide";
import WelcomeHeader from "@/components/overview/WelcomeHeader";
import AnalyticsPanel from "@/components/overview/AnalyticsPanel";

export default function Overview() {
  return (
    <div className="page-shell">
      <WelcomeHeader />
      <NeedsAttention />
      <WorkflowGuide />
      <AnalyticsPanel />
      <Launchpad />
    </div>
  );
}
