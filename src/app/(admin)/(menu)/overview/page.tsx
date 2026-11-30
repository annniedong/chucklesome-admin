"use client";

import { useEffect, useState } from "react";
import OverviewCard from "@/components/card/OverviewCard";
import {
  fetchNewThisWeekCounts,
  fetchProfilesCount,
  fetchScreenshotsCount,
  fetchSharesCount,
  type WeeklyCounts,
} from "@/app/actions/overview";
import { CaptionService } from "@/services/captions.service";
import { Users, Share2, Camera, Flame } from "lucide-react";
import { OverviewChart } from "@/components/chart/OverviewChart";
import NeedsAttention from "@/components/overview/NeedsAttention";
import Launchpad from "@/components/overview/Launchpad";
import WorkflowGuide from "@/components/workflow/WorkflowGuide";
import WelcomeHeader from "@/components/overview/WelcomeHeader";

const NO_WEEKLY: WeeklyCounts = { users: null, shares: null, screenshots: null, captions: null };

export default function Overview() {
  const [totalUsers, setTotalUsers] = useState(0);
  const [totalCaptions, setTotalCaptions] = useState(0);
  const [totalShares, setTotalShares] = useState(0);
  const [totalScreenshots, setTotalScreenshots] = useState(0);
  const [weekly, setWeekly] = useState<WeeklyCounts>(NO_WEEKLY);
  const [isLoadingStats, setIsLoadingStats] = useState(true);

  useEffect(() => {
    const fetchData = async () => {
      setIsLoadingStats(true);
      try {
        const [usersCount, captionsCount, sharesCount, screenshotsCount, weeklyCounts] = await Promise.all([
          fetchProfilesCount(),
          CaptionService.getAllCaptionsCount(),
          fetchSharesCount(),
          fetchScreenshotsCount(),
          fetchNewThisWeekCounts().catch(() => NO_WEEKLY),
        ]);

        setTotalUsers(usersCount);
        setTotalCaptions(captionsCount);
        setTotalShares(sharesCount);
        setTotalScreenshots(screenshotsCount);
        setWeekly(weeklyCounts);
      } catch (error) {
        console.error("Failed to load overview stats:", error);
      } finally {
        setIsLoadingStats(false);
      }
    };

    void fetchData();
  }, []);

  return (
    <div className="page-shell">
      <WelcomeHeader />
      <NeedsAttention />
      <WorkflowGuide />
      <section aria-label="Key stats" className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <OverviewCard title="Users" content={totalUsers} newThisWeek={weekly.users} icon={Users} isLoading={isLoadingStats} />
          <OverviewCard title="Captions" content={totalCaptions} newThisWeek={weekly.captions} icon={Flame} isLoading={isLoadingStats} />
          <OverviewCard title="Shares" content={totalShares} newThisWeek={weekly.shares} icon={Share2} isLoading={isLoadingStats} />
          <OverviewCard title="Screenshots" content={totalScreenshots} newThisWeek={weekly.screenshots} icon={Camera} isLoading={isLoadingStats} />
        </div>
        <OverviewChart />
      </section>
      <Launchpad />
    </div>
  );
}
