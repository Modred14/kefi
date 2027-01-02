import Link from "next/link";

export default function NotFound() {
  return (
    <main className="mx-auto w-full max-w-xl p-4">
      <h1 className="text-xl font-semibold">Page not found</h1>
      <Link href="/" className="inline-flex min-h-11 items-center text-sm text-accent-text underline">
        Go to Home
      </Link>
    </main>
  );
}
