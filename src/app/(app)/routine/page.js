import { Card, Page } from "@/components/ui";
import { requirePageUser } from "@/lib/session";

export const metadata = { title: "Routine | Kefi" };

export default async function RoutinePage() {
  await requirePageUser();
  return (
    <Page title="Routine">
      <Card title="Not built yet">
        <p className="text-sm text-muted">Your daily timeline will appear here in Phase 4.</p>
      </Card>
    </Page>
  );
}
