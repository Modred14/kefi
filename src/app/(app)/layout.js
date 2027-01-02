import { Suspense } from "react";
import AppNav from "@/components/AppNav";
import ThemeSync from "@/components/ThemeSync";
import { getSettings } from "@/lib/notifications/service";
import { currentUser } from "@/lib/session";

async function SavedTheme() {
  const current = await currentUser();
  if (!current) return null;
  const settings = await getSettings(current.db, current.user.id);
  return <ThemeSync theme={settings.theme} />;
}

// This layout does not guard anything: each page checks the session itself.
export default function AppLayout({ children }) {
  return (
    <div className="flex flex-1 flex-col md:flex-row">
      <div className="min-w-0 flex-1 pb-[calc(5rem+env(safe-area-inset-bottom))] md:order-2 md:pb-6">{children}</div>
      <AppNav />
      <Suspense fallback={null}>
        <SavedTheme />
      </Suspense>
    </div>
  );
}
