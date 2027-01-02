import { redirect } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { signInWithGoogle } from "@/app/actions";
import SignInButton from "@/components/SignInButton";
import { auth } from "@/lib/auth";
import { identityFromSession, missingAuthConfig } from "@/lib/auth-policy";

export const metadata = { title: "Sign in | Kefi" };

async function SignIn({ searchParams }) {
  // Read the configuration when someone visits, not when the app is built.
  await connection();
  const missing = missingAuthConfig();
  if (!missing.length && identityFromSession(await auth())) redirect("/");
  const { error } = await searchParams;

  return (
    <>
      {error && (
        <p role="alert" className="text-sm text-danger">
          {error === "AccessDenied" ? "That Google account is not allowed to use Kefi." : "Sign-in failed. Please try again."}
        </p>
      )}
      {missing.length > 0 && <p className="break-words text-sm text-warn">Sign-in is not set up. Missing: {missing.join(", ")}</p>}
      <form action={signInWithGoogle}>
        <SignInButton disabled={missing.length > 0} />
      </form>
    </>
  );
}

export default function SignInPage({ searchParams }) {
  return (
    <main className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center gap-4 p-4">
      <header>
        <h1 className="text-xl font-semibold">Kefi</h1>
        <p className="text-sm text-muted">A private accountability assistant.</p>
      </header>
      <Suspense fallback={<p className="text-sm text-muted">Loading...</p>}>
        <SignIn searchParams={searchParams} />
      </Suspense>
    </main>
  );
}
