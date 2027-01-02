"use client";

import { useState } from "react";
import { Check, X } from "lucide-react";
import { Card } from "@/components/ui";

const iconButton = "flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-line disabled:opacity-40";

function Slot({ position, priority, busy, onSave, onRemove }) {
  const [draft, setDraft] = useState("");

  if (!priority) {
    return (
      <form
        className="flex gap-2"
        onSubmit={async (event) => {
          event.preventDefault();
          const title = draft.trim();
          if (title && (await onSave(position, title, false))) setDraft("");
        }}
      >
        <input
          aria-label={`Priority ${position}`}
          placeholder={`Priority ${position}`}
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
          maxLength={120}
          className="min-h-11 min-w-0 flex-1 rounded-xl border border-line bg-bg px-3 text-base"
        />
        <button type="submit" disabled={busy || !draft.trim()} className="min-h-11 rounded-xl border border-line px-4 text-sm disabled:opacity-40">
          Add
        </button>
      </form>
    );
  }

  return (
    <div className="flex items-center gap-2">
      <button
        type="button"
        aria-pressed={priority.done}
        aria-label={`Mark "${priority.title}" ${priority.done ? "not done" : "done"}`}
        disabled={busy}
        onClick={() => onSave(position, priority.title, !priority.done)}
        className={`${iconButton} ${priority.done ? "bg-accent text-accent-ink" : ""}`}
      >
        {priority.done && <Check size={20} aria-hidden="true" />}
      </button>
      <span className={`min-w-0 flex-1 break-words text-sm ${priority.done ? "text-muted line-through" : ""}`}>{priority.title}</span>
      <button type="button" aria-label={`Remove "${priority.title}"`} disabled={busy} onClick={() => onRemove(position)} className={`${iconButton} text-muted`}>
        <X size={18} aria-hidden="true" />
      </button>
    </div>
  );
}

export default function Priorities({ priorities, busy, onSave, onRemove }) {
  return (
    <Card title="Today's priorities">
      <div className="space-y-2">
        {[1, 2, 3].map((position) => (
          <Slot
            key={position}
            position={position}
            priority={priorities.find((p) => p.position === position)}
            busy={busy.has(`priority:${position}`)}
            onSave={onSave}
            onRemove={onRemove}
          />
        ))}
      </div>
    </Card>
  );
}
