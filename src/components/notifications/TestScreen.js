"use client";

import Link from "next/link";
import { ChevronLeft } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { api, readDevice, subscribeDevice } from "./browser";
import History from "./History";
import { Button, Card, Row } from "@/components/ui";

const CHANNELS = { push: "Web Push", telegram: "Telegram" };

export default function TestScreen() {
  const [view, setView] = useState("loading"); // loading | ready | error
  const [status, setStatus] = useState(null);
  const [device, setDevice] = useState(null);
  const [busy, setBusy] = useState("");
  const [message, setMessage] = useState(null);
  const [telegramLink, setTelegramLink] = useState("");

  const refresh = useCallback(async () => {
    try {
      const [nextStatus, nextDevice] = await Promise.all([
        api("/api/status"),
        readDevice().catch(() => ({ supported: false, permission: "unsupported", failed: true })),
      ]);
      setStatus(nextStatus);
      setDevice(nextDevice);
      if (nextStatus.telegram) setTelegramLink("");
      setView("ready");
    } catch (error) {
      setMessage({ tone: "bad", text: error.message });
      setView((current) => (current === "ready" ? current : "error"));
    }
  }, []);

  useEffect(() => {
    const onVisible = () => document.visibilityState === "visible" && refresh();
    const first = setTimeout(refresh, 0);
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      clearTimeout(first);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [refresh]);

  // Keeps the log current while a test is in flight. Scheduling itself happens on the server.
  const waiting = status?.history?.some((item) => item.status === "pending" || item.status === "processing");
  useEffect(() => {
    if (!waiting) return undefined;
    const timer = setInterval(refresh, 10_000);
    return () => clearInterval(timer);
  }, [waiting, refresh]);

  async function run(name, action, success) {
    setBusy(name);
    setMessage(null);
    try {
      const result = await action();
      const text = typeof success === "function" ? success(result) : success;
      if (text) setMessage({ tone: "good", text });
    } catch (error) {
      setMessage({ tone: "bad", text: error.message });
    } finally {
      await refresh();
      setBusy("");
    }
  }

  const test = (channel, mode) =>
    run(
      `${channel}-${mode}`,
      () => api("/api/notifications/test", "POST", { channel, mode, requestId: crypto.randomUUID() }),
      (result) => {
        if (mode === "delayed") return "Scheduled for 2 minutes from now. You can close Kefi.";
        return result.summary?.accepted
          ? "Accepted by the provider. Check your phone and watch."
          : "The provider did not accept it. See the delivery log.";
      },
    );

  const formatTime = (value) =>
    new Intl.DateTimeFormat("en-GB", {
      timeZone: status?.timezone ?? "Africa/Lagos",
      day: "numeric",
      month: "short",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
    }).format(new Date(value));

  const ready = view === "ready" && status && device;
  const thisDevice = ready && status.devices?.find((d) => d.endpointHash === device.endpointHash);
  const hasTarget = ready && { push: status.devices?.length > 0, telegram: Boolean(status.telegram) };
  const missing = ready ? Object.entries(status.missing).filter(([, names]) => names.length) : [];
  const needsInstall = ready && device.ios && !device.standalone;

  return (
    <main className="mx-auto w-full max-w-xl space-y-4 p-4">
      <Link href="/settings" className="-ml-1 inline-flex min-h-11 items-center gap-1 text-sm text-accent-text">
        <ChevronLeft size={18} aria-hidden="true" />
        Settings
      </Link>
      <header>
        <h1 className="text-xl font-semibold">Notifications</h1>
        <p className="text-sm text-muted">
          Channels, tests and delivery log.{" "}
          <Link href="/install" className="text-accent-text underline">
            iPhone install guide
          </Link>
        </p>
      </header>

      <p role="status" aria-live="polite" className={`text-sm ${message?.tone === "bad" ? "text-danger" : "text-accent-text"}`}>
        {message?.text}
      </p>

      {view === "loading" && <p className="text-sm text-muted">Loading...</p>}
      {view === "error" && <Button onClick={refresh}>Try again</Button>}

      {ready && (missing.length > 0 || status.databaseError) && (
        <Card title="Setup is incomplete">
          {status.databaseError && <p className="text-sm text-danger">{status.databaseError}</p>}
          {missing.map(([group, names]) => (
            <p key={group} className="break-words text-sm text-fg">
              {group}: {names.join(", ")}
            </p>
          ))}
        </Card>
      )}

      {ready && !status.databaseError && (
        <>
          <Card title="Status">
            <dl>
              <Row label="Permission" value={device.failed ? "Could not check" : device.permission} tone={device.permission === "granted" ? "good" : "neutral"} />
              <Row label="Installed app" value={device.standalone ? "Yes, opened from Home Screen" : "Not detected (browser tab)"} />
              <Row label="This device" value={thisDevice ? "Subscribed" : "Not subscribed"} tone={thisDevice ? "good" : "neutral"} />
              <Row label="Telegram" value={status.telegram ? `Connected${status.telegram.username ? ` (@${status.telegram.username})` : ""}` : "Not connected"} tone={status.telegram ? "good" : "neutral"} />
              <Row label="Last attempt" value={status.lastAttempt ? `${formatTime(status.lastAttempt.at)}, ${status.lastAttempt.result}` : "None"} />
              <Row label="Last accepted by provider" value={status.lastAccepted ? formatTime(status.lastAccepted.at) : "None"} />
              <Row
                label="Last delivery error"
                value={status.lastAttempt?.error ?? status.history.find((h) => h.lastError)?.lastError ?? "None"}
                tone={status.lastAttempt?.error ? "bad" : "neutral"}
              />
            </dl>
            <p className="mt-2 text-xs text-muted">
              Accepted means Apple or Telegram took the message. It does not prove your phone or watch showed it.
            </p>
          </Card>

          <Card title="Channel for scheduled tests">
            <div role="radiogroup" aria-label="Notification channel" className="grid grid-cols-2 gap-2">
              {Object.entries(CHANNELS).map(([value, label]) => (
                <Button
                  key={value}
                  role="radio"
                  aria-checked={status.channel === value}
                  variant={status.channel === value ? "primary" : "secondary"}
                  disabled={Boolean(busy)}
                  onClick={() => run("channel", () => api("/api/settings/channel", "PUT", { channel: value }))}
                >
                  {label}
                </Button>
              ))}
            </div>
            <Button
              className="mt-3"
              disabled={Boolean(busy) || !hasTarget[status.channel]}
              onClick={() => test(status.channel, "delayed")}
            >
              Send a {CHANNELS[status.channel]} test in 2 minutes
            </Button>
            {!hasTarget[status.channel] && <p className="mt-2 text-sm text-muted">Set up {CHANNELS[status.channel]} below first.</p>}
          </Card>

          <Card title="Web Push">
            {needsInstall && (
              <p className="mb-3 text-sm text-warn">On iPhone, add Kefi to your Home Screen and open it from there first.</p>
            )}
            {!device.supported && !needsInstall && <p className="mb-3 text-sm text-warn">This browser does not support Web Push.</p>}
            <div className="space-y-2">
              {!thisDevice && (
                <Button
                  variant="primary"
                  disabled={Boolean(busy) || !device.supported || !status.vapidPublicKey}
                  onClick={() => run("subscribe", () => subscribeDevice(status.vapidPublicKey), "This device is subscribed.")}
                >
                  Enable notifications on this device
                </Button>
              )}
              <Button disabled={Boolean(busy) || !hasTarget.push} onClick={() => test("push", "now")}>
                Send test notification
              </Button>
            </div>
            {status.devices.length > 0 && (
              <ul className="mt-3 space-y-2">
                {status.devices.map((d) => (
                  <li key={d.id} className="flex items-center justify-between gap-3 text-sm">
                    <span>
                      {d.label}
                      {d.endpointHash === device.endpointHash ? ", this device" : ""}
                    </span>
                    <button
                      type="button"
                      className="min-h-11 px-2 text-danger underline disabled:opacity-40"
                      disabled={Boolean(busy)}
                      onClick={() =>
                        run(
                          "remove",
                          async () => {
                            await api("/api/push/subscriptions", "DELETE", { id: d.id });
                            if (d.endpointHash === device.endpointHash) await device.subscription?.unsubscribe();
                          },
                          "Device removed.",
                        )
                      }
                    >
                      Remove
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </Card>

          <Card title="Telegram">
            {status.telegram ? (
              <div className="space-y-2">
                <Button disabled={Boolean(busy)} onClick={() => test("telegram", "now")}>
                  Send Telegram test
                </Button>
                <Button disabled={Boolean(busy)} onClick={() => run("disconnect", () => api("/api/telegram/link", "DELETE"), "Telegram disconnected.")}>
                  Disconnect Telegram
                </Button>
              </div>
            ) : (
              <div className="space-y-2">
                <Button disabled={Boolean(busy) || status.missing.telegram.length > 0} onClick={() => run("register", () => api("/api/telegram/register", "POST"), "Webhook registered with Telegram.")}>
                  1. Register the bot webhook
                </Button>
                <Button
                  variant="primary"
                  disabled={Boolean(busy) || status.missing.telegram.length > 0}
                  onClick={() => run("link", async () => setTelegramLink((await api("/api/telegram/link", "POST")).url))}
                >
                  2. Create a one-time link
                </Button>
                {telegramLink && (
                  <a href={telegramLink} target="_blank" rel="noreferrer" className="flex min-h-12 items-center justify-center rounded-xl border border-accent px-4 text-sm text-accent-text">
                    3. Open Telegram and press Start (expires in 10 minutes)
                  </a>
                )}
                {telegramLink && <Button onClick={refresh}>I pressed Start, check again</Button>}
              </div>
            )}
          </Card>

          <History history={status.history} formatTime={formatTime} />
          <Button onClick={refresh} disabled={Boolean(busy)}>
            Refresh
          </Button>
        </>
      )}
    </main>
  );
}
