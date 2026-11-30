"use server";

import { createClient } from "@/utils/supabase/server";

export async function fetchProfilesCount(): Promise<number> {
  const supabase = await createClient();

  try {
    const { count, error } = await supabase
      .from("profiles")
      .select("id", { count: "exact", head: true });

    if (error) {
      console.error("Error counting profiles:", error);
      return 0;
    }

    return count ?? 0;
  } catch (error) {
    console.error("Error getting profiles count:", error);
    return 0;
  }
}

export async function fetchSharesCount(): Promise<number> {
  const supabase = await createClient();

  try {
    const { count, error } = await supabase
      .from("shares")
      .select("id", { count: "exact", head: true });

    if (error) {
      console.error("Error counting shares:", error);
      return 0;
    }

    return count ?? 0;
  } catch (error) {
    console.error("Error getting shares count:", error);
    return 0;
  }
}

export async function fetchScreenshotsCount(): Promise<number> {
  const supabase = await createClient();

  try {
    const { count, error } = await supabase
      .from("screenshots")
      .select("id", { count: "exact", head: true });

    if (error) {
      console.error("Error counting screenshots:", error);
      return 0;
    }

    return count ?? 0;
  } catch (error) {
    console.error("Error getting screenshots count:", error);
    return 0;
  }
}

export type WeeklyCounts = {
  users: number | null;
  shares: number | null;
  screenshots: number | null;
  captions: number | null;
};

// Rows created in the last 7 days, for the "+N in the last 7 days" line on each
// Overview card. A table that cannot be counted returns null, so its card shows no line.
export async function fetchNewThisWeekCounts(): Promise<WeeklyCounts> {
  const supabase = await createClient();
  const since = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString();

  const countSince = async (table: "profiles" | "shares" | "screenshots" | "captions") => {
    try {
      const { count, error } = await supabase
        .from(table)
        .select("id", { count: "exact", head: true })
        .gte("created_datetime_utc", since);
      if (error) {
        console.error(`Error counting new ${table}:`, error);
        return null;
      }
      return count ?? 0;
    } catch (error) {
      console.error(`Error counting new ${table}:`, error);
      return null;
    }
  };

  const [users, shares, screenshots, captions] = await Promise.all([
    countSince("profiles"),
    countSince("shares"),
    countSince("screenshots"),
    countSince("captions"),
  ]);
  return { users, shares, screenshots, captions };
}
