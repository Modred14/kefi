"use client";

import { useState } from "react";
import { api } from "./browser";
import { Button, Card } from "./ui";

export default function SetupGate({ onUnlocked }) {
  const [secret, setSecret] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(event) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      await api("/api/setup/session", "POST", { secret: secret.trim() });
      await onUnlocked();
    } catch (failure) {
      setError(failure.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card title="Unlock the test screen">
      <form onSubmit={submit} className="space-y-3">
        <label htmlFor="secret" className="block text-sm text-zinc-400">
          Setup secret (SETUP_SECRET)
        </label>
        <input
          id="secret"
          type="password"
          autoComplete="current-password"
          value={secret}
          onChange={(event) => setSecret(event.target.value)}
          className="min-h-12 w-full rounded-xl border border-white/15 bg-black px-3 text-base"
        />
        {error && (
          <p role="alert" className="text-sm text-red-300">
            {error}
          </p>
        )}
        <Button type="submit" variant="primary" disabled={busy || !secret.trim()}>
          {busy ? "Checking..." : "Unlock"}
        </Button>
      </form>
    </Card>
  );
}
