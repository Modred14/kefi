"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { api } from "@/components/notifications/browser";
import { applyTheme } from "@/components/theme";
import { Button } from "@/components/ui";

export default function ThemePicker({ theme }) {
  const router = useRouter();
  const [selected, setSelected] = useState(theme);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function choose(next) {
    if (next === selected) return;
    const previous = selected;
    setSelected(next);
    applyTheme(next);
    setBusy(true);
    setError("");
    try {
      await api("/api/settings/profile", "PUT", { theme: next });
      router.refresh();
    } catch (failure) {
      setSelected(previous);
      applyTheme(previous);
      setError(failure.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <div role="radiogroup" aria-label="Theme" className="grid grid-cols-2 gap-2">
        {[
          ["dark", "Dark"],
          ["light", "Light"],
        ].map(([value, label]) => (
          <Button key={value} role="radio" aria-checked={selected === value} variant={selected === value ? "primary" : "secondary"} disabled={busy} onClick={() => choose(value)}>
            {label}
          </Button>
        ))}
      </div>
      {error && (
        <p role="alert" className="mt-2 text-sm text-danger">
          {error}
        </p>
      )}
    </>
  );
}
