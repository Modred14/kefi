import { Card, Page } from "@/components/ui";
import { requirePageUser } from "@/lib/session";

export const metadata = { title: "Insights | Kefi" };

export default async function InsightsPage() {
  await requirePageUser();
  return (
    <Page title="Insights">
      <Card title="Not built yet">
        <p className="text-sm text-muted">Trends from your real activity will appear here in Phase 10.</p>
      </Card>
    </Page>
  );
}
