import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/utils/supabase/server";
import type { ProfileAdminFlag } from "@/types/profile";
import { ACCESS_DENIED_MESSAGE, DENIED_EMAIL_COOKIE, DENIED_EMAIL_MAX_AGE } from "@/lib/access-denied";

export async function GET(request: NextRequest) {
  const requestUrl = new URL(request.url);
  const code = requestUrl.searchParams.get("code");
  
  // Get the host from headers and construct the origin
  const host = request.headers.get("host") || "";
  const protocol = host.includes("localhost") ? "http" : "https";
  const origin = `${protocol}://${host}`;
  
  const redirectTo = requestUrl.searchParams.get("redirect_to")?.toString();

  if (code) {
    const supabase = await createClient();
    await supabase.auth.exchangeCodeForSession(code);

    try {
      // Get the current user after OAuth flow is complete
      const { data: { user }, error: userError } = await supabase.auth.getUser();
      
      if (userError || !user) {
        console.error("Error getting user:", userError);
        await supabase.auth.signOut({ scope: "local" });
        return NextResponse.redirect(`${origin}/?error=${encodeURIComponent("Failed to get user information")}`);
      }

      // Check if user exists in profiles table and is a superadmin
      const { data: profile, error: profileError } = await supabase
        .from("profiles")
        .select("is_superadmin")
        .eq("id", user.id)
        .single<ProfileAdminFlag>();

      // PGRST116: no profile row yet, which for a new account just means "not an admin".
      if (profileError && profileError.code !== "PGRST116") {
        console.error("Error checking profile:", profileError);
        await supabase.auth.signOut({ scope: "local" });
        return NextResponse.redirect(`${origin}/?error=${encodeURIComponent("Error checking user profile")}`);
      }

      if (!profile || !profile.is_superadmin) {
        console.error("User is not a superadmin:", user.id);
        await supabase.auth.signOut({ scope: "local" });
        const denied = NextResponse.redirect(`${origin}/?error=${encodeURIComponent(ACCESS_DENIED_MESSAGE)}`);
        if (user.email) {
          denied.cookies.set(DENIED_EMAIL_COOKIE, user.email, {
            maxAge: DENIED_EMAIL_MAX_AGE,
            path: "/",
            httpOnly: true,
            sameSite: "lax",
            secure: protocol === "https",
          });
        }
        return denied;
      }

      console.log("Successfully authenticated superadmin:", user.id);
      return NextResponse.redirect(`${origin}/overview`);
    } catch (error) {
      console.error("Unexpected error in auth callback:", error);
      await supabase.auth.signOut({ scope: "local" });
      return NextResponse.redirect(`${origin}/?error=${encodeURIComponent("An unexpected error occurred during sign in")}`);
    }
  }

  return NextResponse.redirect(`${origin}/?error=${encodeURIComponent("No code provided")}`);
} 
