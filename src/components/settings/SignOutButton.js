"use client";

import { useState } from "react";
import { useFormStatus } from "react-dom";
import { signOutOfKefi } from "@/app/actions";
import { api, pushSupported } from "@/components/notifications/browser";
import { Button } from "@/components/ui";

/** Stops this browser receiving Kefi's notifications. Throws if neither side could be told. */
async function forgetThisDevice() {
  if (!pushSupported()) return;
  const registration = await navigator.serviceWorker.getRegistration();
  if (!registration) return;
  const subscription = await registration.pushManager.getSubscription();
  if (subscription) {
    const removed = await api("/api/push/subscriptions", "DELETE", { endpoint: subscription.endpoint }).then(
      () => true,
      () => false,
    );
    const unsubscribed = await subscription.unsubscribe().catch(() => false);
    if (!removed && !unsubscribed) throw new Error("Could not remove this device. Check your connection and try again.");
  }
  // Clear private reminders still on the lock screen.
  for (const notification of await registration.getNotifications()) notification.close();
}

function Submit() {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" variant="danger" disabled={pending}>
      {pending ? "Signing out..." : "Sign out"}
    </Button>
  );
}

export default function SignOutButton() {
  const [error, setError] = useState("");

  async function submit() {
    setError("");
    try {
      await forgetThisDevice();
    } catch (failure) {
      setError(failure.message);
      return;
    }
    await signOutOfKefi();
  }

  return (
    <form action={submit}>
      <Submit />
      {error && (
        <p role="alert" className="mt-2 text-sm text-danger">
          {error}
        </p>
      )}
    </form>
  );
}
