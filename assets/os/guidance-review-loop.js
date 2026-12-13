import { evidenceReference } from "./report-evidence.js";

export const REVIEW_DECISIONS = Object.freeze({continue:"Kontynuacja",change:"Zmiana",pause:"Przerwa",refer:"Skierowanie dalej",close:"Zakończenie tego epizodu"});
export function currentLoopEpisode(loop) { return (loop?.episodes || []).find(item => !item.closed_at) || null; }
export function currentLoopFocus(loop) {
  const episode = currentLoopEpisode(loop);
  return (loop?.focusVersions || []).find(item => item.episode_id === episode?.id && item.is_current) || null;
}
export function effectiveLoopAgreements(loop) {
  const episode = currentLoopEpisode(loop);
  if (!episode) return null;
  const review = [...(loop.reviews || [])].filter(r=>r.episode_id === episode.id)
    .sort((a,b)=>String(b.recorded_at).localeCompare(String(a.recorded_at)) || String(b.reviewed_on).localeCompare(String(a.reviewed_on)))[0];
  return {presence:review?.presence_agreement ?? episode.presence_agreement,decisions:review?.decisions_agreement ?? episode.decisions_agreement,sourceId:review?.id || episode.id};
}
export function loopReviewAnchors(loop, today = new Date().toISOString().slice(0,10)) {
  const episode = currentLoopEpisode(loop);
  if (!episode) return [];
  return [4,8,12].map(week => {
    const date = new Date(`${episode.started_on}T12:00:00Z`);
    date.setUTCDate(date.getUTCDate()+week*7);
    const dueOn = date.toISOString().slice(0,10);
    const reviews = (loop.reviews || []).filter(item => item.episode_id === episode.id && item.anchor_week === week);
    return {week,dueOn,reviews,state:reviews.length ? "recorded" : today >= dueOn ? "due" : "upcoming"};
  });
}
export function latestLoopTwelveWeekReview(loop) {
  const episode = currentLoopEpisode(loop);
  return (loop?.reviews || []).filter(item => item.episode_id === episode?.id && item.anchor_week === 12)
    .sort((a,b) => String(b.recorded_at).localeCompare(String(a.recorded_at)))[0] || null;
}
export function loopReviewInput(values, candidates, episode, focus, requestId, contextSha256) {
  const sources = candidates.filter((_,index) => values[`source_${index}`] === true).map(evidenceReference);
  if (!episode || !focus || sources.length < 1 || sources.length > 7 || !REVIEW_DECISIONS[values.decision]) {
    const error = new Error("Wybierz jawną decyzję oraz od 1 do 7 dokładnych źródeł.");
    error.displayMessage = error.message; throw error;
  }
  return {p_episode_id:episode.id,p_review_id:requestId,p_anchor_week:Number(values.anchor_week),
    p_reviewed_on:values.reviewed_on,p_focus_version_id:focus.id,p_home_plan_id:values.home_plan_id,
    p_interpretation:values.interpretation,p_decision:values.decision,p_rationale:values.rationale,
    p_presence:values.presence,p_decisions:values.decisions,p_next_review_on:values.next_review_on || null,p_sources:sources,p_expected_context_sha256:contextSha256};
}
