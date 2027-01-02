import ProfileForm from "@/components/settings/ProfileForm";
import SignOutButton from "@/components/settings/SignOutButton";
import ThemePicker from "@/components/settings/ThemePicker";
import { Card, LinkRow, Page } from "@/components/ui";
import { getSettings } from "@/lib/notifications/service";
import { requirePageUser } from "@/lib/session";

export const metadata = { title: "Settings | Kefi" };

export default async function SettingsPage() {
  const { db, user } = await requirePageUser();
  const settings = await getSettings(db, user.id);
  const timezones = [...new Set([settings.timezone, ...Intl.supportedValuesOf("timeZone")])];

  return (
    <Page title="Settings">
      <Card title="Profile">
        <ProfileForm name={user.name ?? ""} timezone={settings.timezone} timezones={timezones} />
      </Card>
      <Card title="Appearance">
        <ThemePicker theme={settings.theme} />
      </Card>
      <Card title="Notifications">
        <LinkRow href="/settings/notifications" label="Channels and tests" detail="Web Push, Telegram, delivery log" />
        <LinkRow href="/install" label="Install on iPhone" detail="Add Kefi to your Home Screen" />
      </Card>
      <Card title="Account">
        <p className="mb-3 break-words text-sm text-muted">{user.email}</p>
        <SignOutButton />
        <p className="mt-2 text-xs text-muted">Signing out stops notifications to this device. Telegram stays connected.</p>
      </Card>
    </Page>
  );
}
