import { ShieldAlert } from "lucide-react";

// Shown on the landing page after someone signs in with an account that is not an
// admin. It says which account was used and how to get in, instead of a bare error.
export function AccessDeniedHelp({ email }: { email: string | null }) {
  return (
    <div role="alert" className="w-full space-y-2 rounded-lg border border-destructive/40 bg-destructive/5 p-4 text-left text-sm">
      <p className="flex items-center gap-2 font-semibold text-destructive">
        <ShieldAlert className="h-4 w-4 shrink-0" aria-hidden />
        This account doesn&apos;t have admin access yet
      </p>
      <p className="text-muted-foreground">
        {email ? (
          <>
            You signed in as <span className="font-medium text-foreground">{email}</span>.
          </>
        ) : (
          "You signed in with an account that isn't an admin."
        )}{" "}
        Only Crackd admins can open the console.
      </p>
      <ul className="list-disc space-y-1 pl-5 text-muted-foreground">
        <li>Used the wrong Google account? Log in again and pick the right one.</li>
        <li>New here? Send this email address to a Crackd admin and ask them to turn on admin access, then log in again.</li>
      </ul>
    </div>
  );
}
