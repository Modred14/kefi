import Dashboard from "@/components/dashboard/Dashboard";
import { loadDashboard } from "@/lib/dashboard";
import { ensureDefaults } from "@/lib/defaults";
import { requirePageUser } from "@/lib/session";

export default async function Home() {
  const { db, user } = await requirePageUser();
  await ensureDefaults(db, user.id);
  const now = new Date();
  const data = await loadDashboard(db, user.id, now);
  const name = user.name?.split(" ")[0] ?? "";
  // The key resets the screen's local state when a new day starts.
  return <Dashboard key={data.date} data={data} name={name} serverNow={now.getTime()} />;
}
