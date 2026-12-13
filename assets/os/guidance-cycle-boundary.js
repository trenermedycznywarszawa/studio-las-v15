import { currentLoopEpisode } from "./guidance-review-loop.js";

export function timestamp(value) { const parsed = Date.parse(String(value || "")); return Number.isFinite(parsed) ? parsed : 0; }

export function currentCycleBoundary(workspace) {
  const episode = currentLoopEpisode(workspace.guidanceLoop);
  if (episode) return timestamp(episode.started_on);
  const client = workspace?.client || {};
  const latestPwdTime = Math.max(0, ...(workspace?.sessions || [])
    .filter(session => session.session_type === "pwd")
    .map(session => timestamp(session.date || session.created_at)));
  const explicitBoundary = Math.max(timestamp(client.start_date), latestPwdTime);
  return explicitBoundary || timestamp(client.created_at);
}
