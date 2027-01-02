import { Card } from "@/components/ui";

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
        <p className="text-sm text-muted">No notifications yet. Send a test above.</p>
      ) : (
        <ul className="space-y-3">
          {history.map((item) => (
            <li key={item.id} className="rounded-xl border border-line p-3 text-sm">
              <div className="flex justify-between gap-3">
                <span className="font-medium">
                  {item.title} ({item.channel === "push" ? "Web Push" : "Telegram"})
                </span>
                <span className={item.status === "failed" || item.status === "expired" ? "text-danger" : "text-accent-text"}>
                  {STATUS[item.status] ?? item.status}
                </span>
              </div>
              <p className="text-muted">Scheduled for {formatTime(item.scheduledFor)}</p>
              {item.lastError && <p className="break-words text-danger">{item.lastError}</p>}
              {item.attempts.map((attempt) => (
                <p key={attempt.id} className="break-words text-muted">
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
