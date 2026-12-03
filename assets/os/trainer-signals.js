import { collectAttentionSignals, signalIdentity, signalInstanceKey, signalTypeLabel, withoutReviewedSignals } from "./decision-support.js";
import { collectTrainingSignals } from "./training-signals.js";
export function collectWorkspaceSignals(workspace = {}) {
 const signals = [
  ...collectTrainingSignals(workspace.trainingAttentionSources || []),
  ...(workspace.questionnaireAssignments || workspace.questionnaireOverview?.assignments || [])
   .filter(assignment=>assignment.status === "submitted" && assignment.submitted_at)
   .map(assignment=>{
    const source={id:"questionnaire-submitted",source:"questionnaire",sourceDate:assignment.submitted_at,sourceId:assignment.id,sourceRevision:assignment.submitted_at};
    return {...source,signalKey:signalInstanceKey(source),level:"review",label:"Ankieta przekazana do przeglądu",context:"Klient przekazał ankietę przed PWD. Otwórz kartę, aby zapoznać się z odpowiedziami.",trainerQuestion:"Czy zapoznałeś się z przekazaną ankietą i co wymaga dalszej rozmowy?"};
   }),
  ...(workspace.sessions || []).flatMap(session=>collectAttentionSignals({session}).signals),
  ...(workspace.trainingLoad || []).flatMap(trainingLoad=>collectAttentionSignals({trainingLoad}).signals),
  ...(workspace.preSessionChecks || []).flatMap(preSessionCheck=>collectAttentionSignals({preSessionCheck}).signals),
  ...(workspace.guidanceEvents || []).filter(event=>event.payload?.contact_requested === true || event.contact_requested === "true").map(event=>{
   const source={id:"client-observation",source:"client-response",sourceDate:event.event_date,sourceId:event.id,sourceRevision:event.created_at};
   return {...source,signalKey:signalInstanceKey(source),level:"review",label:"Klient prosi o kontakt",context:event.payload?.note || event.note || "Zapisana odpowiedź klienta.",trainerQuestion:"Czy ta informacja zmienia następne ustalenie?"};
  })
 ];
 const keys=new Set(signals.map(signal=>signal.signalKey));
 for(const review of workspace.signalReviews || []) {
  if(review.outcome==="contact_required" && !review.contact_resolved_at && !keys.has(review.signal_key)) {
   const source=signalIdentity(review.signal_key);
   signals.push({...source,signalKey:review.signal_key,level:"review",label:signalTypeLabel(review.signal_key),context:"Kontakt nadal wymaga potwierdzenia. Pierwotny przegląd pozostaje w historii.",trainerQuestion:"Co ustalono po kontakcie?"});
  }
 }
 const pendingKeys=new Set((workspace.signalReviews || []).filter(r=>r.outcome==="contact_required"&&!r.contact_resolved_at).map(r=>r.signal_key));
 const rank=s=>s.level==="urgent-review"?0:pendingKeys.has(s.signalKey)?1:s.level==="information"?3:2;
 signals.sort((a,b)=>rank(a)-rank(b) || String(b.sourceDate).localeCompare(String(a.sourceDate)));
 return withoutReviewedSignals({...collectAttentionSignals(),signals});
}
