import { cookies } from "next/headers";
import { AuthRedirect } from "@/components/AuthRedirect";
import { GoogleSignInButton } from "@/components/GoogleSignInButton";
import { FormMessage, type Message } from "@/components/FormMessage";
import { AccessDeniedHelp } from "@/components/AccessDeniedHelp";
import { ACCESS_DENIED_MESSAGE, DENIED_EMAIL_COOKIE } from "@/lib/access-denied";

export default async function LandingPage(props: {
  searchParams: Promise<Message>;
}) {
  const searchParams = await props.searchParams;
  const accessDenied = "error" in searchParams && searchParams.error === ACCESS_DENIED_MESSAGE;
  const deniedEmail = accessDenied ? (await cookies()).get(DENIED_EMAIL_COOKIE)?.value ?? null : null;

  return (
    <div className="page-shell mx-auto mt-6 flex max-w-xl flex-col items-center text-center">
      <AuthRedirect />
      <div className="page-header items-center">
        <p className="page-subtitle">A hub for managing the funny business.</p>
      </div>
      <div className="surface-card w-full max-w-sm">
        <div className="flex flex-col gap-4 items-center">
          <GoogleSignInButton />
          {accessDenied ? <AccessDeniedHelp email={deniedEmail} /> : <FormMessage message={searchParams} />}
        </div>
      </div>
    </div>
  );
}
