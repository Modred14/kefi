import TestScreen from "@/components/notifications/TestScreen";
import { requirePageUser } from "@/lib/session";

export const metadata = { title: "Notifications | Kefi" };

export default async function NotificationsPage() {
  await requirePageUser();
  return <TestScreen />;
}
