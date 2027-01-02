import Link from "next/link";

export const metadata = { title: "Install Kefi on iPhone" };

const STEPS = [
  "Use iOS 16.4 or later (18.4 or later is better). Check Settings, General, About.",
  "Open your Kefi address in Safari.",
  "Tap the Share button, then Add to Home Screen, then Add. If there is an Open as Web App switch, leave it on.",
  "Open Kefi from the new Home Screen icon, not from Safari.",
  "Sign in with Google again. The installed app does not share Safari's sign-in.",
  "Go to Settings in Kefi, then Channels and tests.",
  "Tap Enable notifications on this device, then Allow.",
  "In Settings, Notifications, Kefi: allow Lock Screen, Notification Centre and Banners, and turn Sounds on.",
  "Turn off any Focus mode while testing, or add Kefi to its allowed apps.",
];

export default function InstallPage() {
  return (
    <main className="mx-auto w-full max-w-xl p-4">
      <Link href="/" className="inline-flex min-h-11 items-center text-sm text-accent-text underline">
        Back to Kefi
      </Link>
      <h1 className="mb-4 text-xl font-semibold">Install Kefi on your iPhone</h1>
      <ol className="list-decimal space-y-3 pl-5 text-sm text-fg">
        {STEPS.map((step) => (
          <li key={step}>{step}</li>
        ))}
      </ol>
    </main>
  );
}
