import { create, detailsForm, formatDate, recordList } from "./common.js";
import { REVIEW_DECISIONS } from "../guidance-review-loop.js";
import { reviewReportButton } from "./report-evidence.js";

// Trainer-only projection of the canonical snapshot, including closed episodes.
export function guidanceLoopHistory(loop,workspace=null) {
  if (!loop?.enabled) return null;
  const episodes = [...(loop.episodes || [])].sort((a,b)=>String(b.opened_at).localeCompare(String(a.opened_at)));
  return detailsForm("Historia epizodów, Focus i Review", recordList(episodes, episode => {
    const focuses = (loop.focusVersions || []).filter(f=>f.episode_id===episode.id).sort((a,b)=>a.version-b.version);
    const reviews = (loop.reviews || []).filter(r=>r.episode_id===episode.id).sort((a,b)=>String(a.recorded_at).localeCompare(String(b.recorded_at)));
    return create("article", {className:"record loop-episode-history"}, [
      create("h4", {text:`Epizod od ${formatDate(episode.started_on)} · ${episode.closed_at ? "zamknięty" : "otwarty"}`}),
      create("p", {text:`Początkowe Presence: ${episode.presence_agreement}. Początkowe Decisions: ${episode.decisions_agreement}.`}),
      ...focuses.map(f=>create("div", {className:"record"}, [
        create("strong", {text:`Focus v${f.version}: ${f.focus}`}),
        create("p", {className:"preserve-lines",text:f.rationale})
      ])),
      ...reviews.map(r=>create("div", {className:"record"}, [
        create("strong", {text:`Review ${r.anchor_week} · ${formatDate(r.reviewed_on)} · ${REVIEW_DECISIONS[r.decision] || r.decision}`}),
        create("p", {text:`Powiązany Focus v${focuses.find(f=>f.id===r.focus_version_id)?.version ?? "—"}`}),
        create("p", {className:"preserve-lines",text:r.interpretation}),
        create("p", {className:"preserve-lines",text:r.rationale}),
        create("p", {text:`Presence: ${r.presence_agreement}. Decisions: ${r.decisions_agreement}.`}),
        workspace?reviewReportButton(workspace,r):null
      ]))
    ]);
  }, "Nie zapisano jeszcze epizodu."));
}
