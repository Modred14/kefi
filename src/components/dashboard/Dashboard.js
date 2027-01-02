"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { api } from "@/components/notifications/browser";
import { Card } from "@/components/ui";
import { currentAndNext, duration, greeting, localParts, routineDate } from "@/lib/day";
import { dayProgress, kefiMessage } from "@/lib/progress";
import Companion from "./Companion";
import Habits, { stepFor } from "./Habits";
import Priorities from "./Priorities";
import ProgressRing from "./ProgressRing";

export default function Dashboard({ data, name, serverNow }) {
  const router = useRouter();
  const [now, setNow] = useState(serverNow);
  const [habits, setHabits] = useState(data.habits);
  const [priorities, setPriorities] = useState(data.priorities);
  const [source, setSource] = useState(data);
  const [busy, setBusy] = useState(() => new Set());
  const [error, setError] = useState("");

  // Take the server's newer copy after a refresh.
  if (source !== data) {
    setSource(data);
    setHabits(data.habits);
    setPriorities(data.priorities);
  }

  useEffect(() => {
    const tick = () => setNow(Date.now());
    const onVisible = () => {
      if (document.visibilityState !== "visible") return;
      tick();
      router.refresh();
    };
    const first = setTimeout(tick, 0);
    const timer = setInterval(tick, 15_000);
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      clearTimeout(first);
      clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [router]);

  const newDay = routineDate(new Date(now), data.timeZone, data.dayStart) !== data.date;
  useEffect(() => {
    if (newDay) router.refresh();
  }, [newDay, router]);

  /** Shows the change at once, then saves it. A failed save puts the old value back. */
  async function save(key, apply, request, revert) {
    setBusy((current) => new Set(current).add(key));
    setError("");
    apply();
    try {
      await request();
      return true;
    } catch (failure) {
      revert();
      setError(`Not saved. ${failure.message}`);
      if (failure.status === 409) router.refresh();
      return false;
    } finally {
      setBusy((current) => {
        const next = new Set(current);
        next.delete(key);
        return next;
      });
    }
  }

  const setAmount = (id, amount) => setHabits((list) => list.map((h) => (h.id === id ? { ...h, amount } : h)));

  const addProgress = (habit, amount) =>
    save(
      habit.id,
      () => setAmount(habit.id, habit.amount + amount),
      async () => {
        const result = await api("/api/habits/progress", "POST", {
          habitId: habit.id,
          date: data.date,
          amount,
          requestId: crypto.randomUUID(),
        });
        setAmount(habit.id, result.amount);
      },
      () => setAmount(habit.id, habit.amount),
    );

  const undo = (habit) =>
    save(
      habit.id,
      () => setAmount(habit.id, habit.type === "boolean" ? 0 : habit.amount),
      async () => setAmount(habit.id, (await api("/api/habits/progress", "DELETE", { habitId: habit.id, date: data.date })).amount),
      () => setAmount(habit.id, habit.amount),
    );

  const setSlot = (position, value) =>
    setPriorities((list) => [...list.filter((p) => p.position !== position), ...(value ? [value] : [])]);
  const slot = (position) => priorities.find((p) => p.position === position);

  const savePriority = (position, title, done) => {
    const before = slot(position);
    return save(
      `priority:${position}`,
      // A new priority appears only once saved, so the typed text is never lost.
      () => before && setSlot(position, { position, title, done }),
      async () => {
        await api("/api/priorities", "PUT", { date: data.date, position, title, done });
        setSlot(position, { position, title, done });
      },
      () => setSlot(position, before),
    );
  };

  const removePriority = (position) => {
    const before = slot(position);
    return save(
      `priority:${position}`,
      () => setSlot(position, null),
      () => api("/api/priorities", "DELETE", { date: data.date, position }),
      () => setSlot(position, before),
    );
  };

  const clock = new Date(now);
  const { minutes } = localParts(clock, data.timeZone);
  const format = (options) => new Intl.DateTimeFormat("en-GB", { timeZone: data.timeZone, ...options }).format(clock);
  const progress = dayProgress(habits);
  const { current, next, minutesUntilNext } = currentAndNext(data.activities, clock, data.timeZone, data.dayStart);
  const message = kefiMessage({
    minutes,
    ...progress,
    priorities: priorities.length,
    openPriorities: priorities.filter((p) => !p.done).length,
  });
  // Quick logging for the things done in small pieces through the day.
  const quick = habits.filter((h) => h.quick);

  return (
    <main className="mx-auto w-full max-w-xl space-y-4 p-4">
      <header>
        <h1 className="text-xl font-semibold">
          {greeting(minutes)}
          {name ? `, ${name}` : ""}.
        </h1>
        <p className="text-sm text-muted">
          {format({ weekday: "long", day: "numeric", month: "long" })}, {format({ hour: "2-digit", minute: "2-digit" })}
        </p>
      </header>

      <Card>
        <div className="flex items-center gap-4">
          <ProgressRing percent={progress.percent} label={`${progress.percent}% of today's habits`} />
          <div className="min-w-0">
            <p className="text-base font-semibold">
              {progress.done} of {progress.total} habits
            </p>
            <p className="text-sm text-muted">
              Streak: {data.streak} {data.streak === 1 ? "day" : "days"}
            </p>
            <p className="text-xs text-muted">A day counts when half your habits are done.</p>
          </div>
        </div>
      </Card>

      <Card>
        <div className="flex items-center gap-3">
          <Companion percent={progress.percent} />
          <p className="text-sm">{message}</p>
        </div>
      </Card>

      <Card title="Now">
        <p className="text-base">{current ? current.title : "Nothing scheduled right now"}</p>
        <p className="mt-1 text-sm text-muted">
          {next ? `Next: ${next.title} at ${next.startTime.slice(0, 5)}, in ${duration(minutesUntilNext)}` : "Nothing else today"}
        </p>
      </Card>

      <p role="alert" className="text-sm text-danger empty:hidden">
        {error}
      </p>

      {quick.length > 0 && (
        <div className="grid grid-cols-3 gap-2">
          {quick.map((habit) => (
            <button
              key={habit.id}
              type="button"
              disabled={busy.has(habit.id)}
              onClick={() => addProgress(habit, stepFor(habit))}
              className="min-h-14 rounded-xl border border-line bg-surface px-2 text-xs disabled:opacity-40"
            >
              <span className="block text-sm font-medium">
                +{stepFor(habit)} {habit.unit === "glasses" ? "glass" : habit.unit}
              </span>
              <span className="text-muted">{habit.title}</span>
            </button>
          ))}
        </div>
      )}

      <Priorities priorities={priorities} busy={busy} onSave={savePriority} onRemove={removePriority} />
      <Habits habits={habits} busy={busy} onAdd={addProgress} onUndo={undo} />
    </main>
  );
}
