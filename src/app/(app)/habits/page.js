import { Card, Page } from "@/components/ui";
import { requirePageUser } from "@/lib/session";

export const metadata = { title: "Habits | Kefi" };

export default async function HabitsPage() {
  await requirePageUser();
  return (
    <Page title="Habits">
      <Card title="Not built yet">
        <p className="text-sm text-muted">Habit check-ins and streaks will appear here in Phase 5.</p>
      </Card>
    </Page>
  );
}
