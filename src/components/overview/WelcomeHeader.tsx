"use client";

import { useEffect, useState } from "react";
import { supabase } from "@/utils/supabase/client";
import { greetingName, welcomeLine } from "@/lib/greeting";

// The Overview's heading: "Welcome back, Annie", read with the admin's own session.
// It shows "Welcome back" until the name loads, or if there is no name to use.
export default function WelcomeHeader({ name: nameOverride }: { name?: string | null } = {}) {
  const [name, setName] = useState<string | null>(nameOverride ?? null);

  useEffect(() => {
    if (nameOverride !== undefined || !supabase) return;
    const client = supabase;
    let cancelled = false;
    (async () => {
      try {
        const { data: { user } } = await client.auth.getUser();
        if (!user) return;
        const { data: profile } = await client
          .from("profiles")
          .select("first_name")
          .eq("id", user.id)
          .maybeSingle<{ first_name: string | null }>();
        if (!cancelled) setName(greetingName(profile?.first_name, user.user_metadata));
      } catch {
        // Keep the nameless greeting.
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [nameOverride]);

  return (
    <div className="page-header">
      <h1 className="page-title">{welcomeLine(name)}</h1>
      <p className="page-subtitle">Here&apos;s what needs attention, how Crackd is doing, and where to go next.</p>
    </div>
  );
}
