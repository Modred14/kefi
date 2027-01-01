import { Card } from "./ui";

const STATUS = {
  pending: "Waiting",
  processing: "Sending",
  accepted: "Accepted by provider",
  failed: "Failed",
  expired: "Expired, not sent",
};

export default function History({ history, formatTime }) {
  return (
    <Card title="Delivery log">
      {history.length === 0 ? (
        <p className="text-sm text-zinc-400">No notifications yet. Send a test above.</p>
      ) : (
        <ul className="space-y-3">
          {history.map((item) => (
            <li key={item.id} className="rounded-xl border border-white/10 p-3 text-sm">
              <div className="flex justify-between gap-3">
                <span className="font-medium">
                  {item.title} ({item.channel === "push" ? "Web Push" : "Telegram"})
                </span>
                <span className={item.status === "failed" || item.status === "expired" ? "text-red-300" : "text-emerald-300"}>
                  {STATUS[item.status] ?? item.status}
                </span>
              </div>
              <p className="text-zinc-400">Scheduled for {formatTime(item.scheduledFor)}</p>
              {item.lastError && <p className="break-words text-red-300">{item.lastError}</p>}
              {item.attempts.map((attempt) => (
                <p key={attempt.id} className="break-words text-zinc-400">
                  {formatTime(attempt.at)}: {attempt.target}, {attempt.result}
                  {attempt.statusCode ? ` (HTTP ${attempt.statusCode})` : ""}
                  {attempt.error ? `, ${attempt.error}` : ""}
                </p>
              ))}
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
