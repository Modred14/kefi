import { Card, LinkRow, Page } from "@/components/ui";
import { requirePageUser } from "@/lib/session";

// The dashboard replaces this in Phase 3.
export default async function Home() {
  const { user } = await requirePageUser();
  return (
    <Page title="Kefi" subtitle={user.name ? `Signed in as ${user.name}` : undefined}>
      <Card title="Your dashboard is not built yet">
        <p className="text-sm text-muted">It arrives in Phase 3. Notifications already work from here.</p>
        <div className="mt-2">
          <LinkRow href="/settings/notifications" label="Notifications" detail="Subscribe this device and send a test" />
        </div>
      </Card>
    </Page>
  );
}
