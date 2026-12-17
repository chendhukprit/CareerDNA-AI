import {RefreshCw} from "lucide-react"
function date(value) {
  return value
    ? new Date(value).toLocaleString(undefined, {
        dateStyle: "medium",
        timeStyle: "short",
      })
    : "No update yet";
}
export function Sources({ feed, refresh }) {
  const records = feed.registry || [];
  const updated = records
    .filter((r) => r.kind === "jobs")
    .map((r) => r.updated)
    .filter(Boolean)
    .concat(feed.updated || [])
    .sort()
    .at(-1);
  const pending = records.filter((r) => r.status !== "Cached").length;
  return (
    <div className="sources">
      <details>
        <summary>
          Sources ·{" "}
          {updated
            ? "Last job data update " + date(updated)
            : feed.loading
              ? "Checking for updates"
              : "No data retrieved"}{" "}
          {pending > 0 && " · " + pending + " delayed"}
        </summary>
        {feed.interval && (
          <p>
            Scheduled every {feed.interval / 3600} hours. Each time below is the
            last successful retrieval. A cached listing may have closed.
          </p>
        )}
        {records.map((r) => (
          <div key={r.name}>
            <a target="_blank" rel="noopener noreferrer" href={r.url}>
              {r.name}{r.kind === "jobs" ? " careers" : r.kind === "release" ? " releases" : ""} ↗
            </a>
            <span>
              {r.status} · {date(r.updated)}
            </span>
          </div>
        ))}
        <p>
          {feed.status === "Directory only"
            ? "No additional operator import."
            : feed.status}{" "}
          {feed.updated && date(feed.updated)}
        </p>
      </details>
      <button
        className="link"
        disabled={feed.loading}
        onClick={refresh}
        title="Check server cache for updates"
      >
        <RefreshCw />
        Refresh
      </button>
      {feed.error && (
        <p role="alert">
          Couldn’t reach the feed. Previously loaded data may be outdated.
        </p>
      )}
    </div>
  );
}
