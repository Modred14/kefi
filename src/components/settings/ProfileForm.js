"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { api } from "@/components/notifications/browser";
import { Button } from "@/components/ui";

const field = "min-h-12 w-full rounded-xl border border-line bg-bg px-3 text-base";

export default function ProfileForm({ name, timezone, timezones }) {
  const router = useRouter();
  const [values, setValues] = useState({ name, timezone });
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState(null);

  const change = (key) => (event) => {
    setMessage(null);
    setValues((current) => ({ ...current, [key]: event.target.value }));
  };

  async function submit(event) {
    event.preventDefault();
    setBusy(true);
    setMessage(null);
    try {
      await api("/api/settings/profile", "PUT", values);
      setMessage({ bad: false, text: "Saved." });
      router.refresh();
    } catch (error) {
      setMessage({ bad: true, text: error.message });
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="space-y-3">
      <div>
        <label htmlFor="profile-name" className="mb-1 block text-sm text-muted">
          Name
        </label>
        <input id="profile-name" className={field} value={values.name} onChange={change("name")} maxLength={60} required autoComplete="name" />
      </div>
      <div>
        <label htmlFor="profile-timezone" className="mb-1 block text-sm text-muted">
          Timezone
        </label>
        <select id="profile-timezone" className={field} value={values.timezone} onChange={change("timezone")}>
          {timezones.map((zone) => (
            <option key={zone} value={zone}>
              {zone}
            </option>
          ))}
        </select>
      </div>
      <Button type="submit" variant="primary" disabled={busy || !values.name.trim()}>
        {busy ? "Saving..." : "Save profile"}
      </Button>
      <p role="status" className={`text-sm ${message?.bad ? "text-danger" : "text-accent-text"}`}>
        {message?.text}
      </p>
    </form>
  );
}
