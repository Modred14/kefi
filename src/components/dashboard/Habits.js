import { Check, Plus, Undo2 } from "lucide-react";
import { Card } from "@/components/ui";
import { isMet } from "@/lib/progress";

/** How much one tap adds. */
export const stepFor = (habit) => ({ duration: habit.target >= 60 ? 30 : 10, quantity: 5 })[habit.type] ?? 1;

const button = "flex h-11 min-w-11 shrink-0 items-center justify-center gap-1 rounded-xl border border-line px-2 text-sm disabled:opacity-40";

export default function Habits({ habits, busy, onAdd, onUndo }) {
  return (
    <Card title="Habits">
      {habits.length === 0 && <p className="text-sm text-muted">No habits are scheduled today.</p>}
      <ul>
        {habits.map((habit) => {
          const met = isMet(habit);
          const pending = busy.has(habit.id);
          const yesNo = habit.type === "boolean";
          const step = stepFor(habit);
          return (
            <li key={habit.id} className="flex items-center gap-2 border-b border-line py-2 last:border-0">
              {yesNo ? (
                <button
                  type="button"
                  aria-pressed={met}
                  aria-label={`Mark "${habit.title}" ${met ? "not done" : "done"}`}
                  disabled={pending}
                  onClick={() => (met ? onUndo(habit) : onAdd(habit, 1))}
                  className={`${button} ${met ? "bg-accent text-accent-ink" : ""}`}
                >
                  {met && <Check size={20} aria-hidden="true" />}
                </button>
              ) : (
                <span aria-hidden="true" className={`flex h-11 w-11 shrink-0 items-center justify-center ${met ? "text-accent-text" : "text-muted"}`}>
                  {met ? <Check size={20} /> : `${Math.round((habit.amount / habit.target) * 100)}%`}
                </span>
              )}
              <div className="min-w-0 flex-1">
                <p className="break-words text-sm">{habit.title}</p>
                {!yesNo && (
                  <p className="text-xs text-muted">
                    {habit.amount} of {habit.target} {habit.unit}
                  </p>
                )}
              </div>
              {!yesNo && (
                <>
                  {habit.amount > 0 && (
                    <button type="button" aria-label={`Undo the last entry for "${habit.title}"`} disabled={pending} onClick={() => onUndo(habit)} className={`${button} text-muted`}>
                      <Undo2 size={18} aria-hidden="true" />
                    </button>
                  )}
                  <button type="button" aria-label={`Add ${step} ${habit.unit} to "${habit.title}"`} disabled={pending} onClick={() => onAdd(habit, step)} className={button}>
                    <Plus size={16} aria-hidden="true" />
                    {step}
                  </button>
                </>
              )}
            </li>
          );
        })}
      </ul>
    </Card>
  );
}
