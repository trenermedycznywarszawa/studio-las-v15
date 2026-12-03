import { signalInstanceKey } from "./decision-support.js";
import { trainingDateTime } from "./training-format.js";
export const trainingSignalLabel="Wykonanie treningowe do przeglądu";
export function collectTrainingSignals(sources=[]){
 return sources.filter(row=>["stopped","changed","corrected"].includes(row.review_reason)).map(row=>{
  const identity={id:"training-execution-review",source:"training-execution",sourceId:row.id,sourceRevision:row.source_revision,sourceDate:row.occurred_at};
  const reason={stopped:"Przerwane wykonanie",changed:"Zmienione lub częściowe wykonanie",corrected:"Poprawiono wcześniejszy zapis wymagający przeglądu"}[row.review_reason];
  return {...identity,signalKey:signalInstanceKey(identity),level:"review",label:trainingSignalLabel,
   context:`${reason}: ${row.action_name}. ${row.plan_title} · wersja ${row.release_version} · rewizja zapisu ${row.revision} · ${trainingDateTime(row.occurred_at)}.`,
   trainerQuestion:"Czy po sprawdzeniu tego zapisu pozostawiasz program bez zmian, czy potrzebna jest rozmowa lub nowa decyzja?",
   trainingContext:{executionId:row.execution_id,homePlanId:row.home_plan_id,unitId:row.unit_id,itemId:row.item_id,checkpointId:row.checkpoint_id,revision:row.revision,releaseVersion:row.release_version}};
 });
}
