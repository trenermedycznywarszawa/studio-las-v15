// Pure client-side feedback. PostgreSQL revalidates every authorization and value.
export const trainingExecutionStates=Object.freeze(["in_progress","completed","stopped"]);
export const trainingItemStates=Object.freeze(["done_as_planned","changed_or_partial","stopped","not_done"]);
const numbers=new Set(["repetitions","load","durationSeconds","distanceM","restSeconds","rpe","rir"]);
const fail=message=>{throw new Error(message);};
const only=(value,keys)=>{
  if(!value || Array.isArray(value) || typeof value!=="object" || Object.keys(value).some(key=>!keys.includes(key)))fail("Nieznane pola zapisu.");
};
export function validateTrainingPayload(snapshot,unitId,payload,sourceActorType="client") {
  only(payload,["status","occurredAt","items"]);
  if(!trainingExecutionStates.includes(payload.status) || !Array.isArray(payload.items) || !Number.isFinite(Date.parse(payload.occurredAt)))fail("Sprawdź stan i datę wykonania.");
  const seen=new Set();
  for(const result of payload.items){
    only(result,["itemId","status","variant","sets","note","clientEffortTranscribed"]);
    if(seen.has(result.itemId))fail("Działanie zapisano więcej niż raz.");seen.add(result.itemId);
    const item=snapshot.items?.find(row=>row.id===result.itemId && row.training_spec?.unitId===unitId);
    if(!item)fail("Działanie nie należy do tej wersji jednostki.");
    const spec=item.training_spec,fields=spec.requestedFields || {};
    if(spec.recordingLevel===0)fail("Ta praktyka nie wymaga zapisu wykonania.");
    if(!trainingItemStates.includes(result.status))fail("Wybierz opis wykonania.");
    if(result.variant!=="standard" && !Object.hasOwn(spec.variants || {},result.variant))fail("Wybierz wariant ustalony przez trenera.");
    if(Object.hasOwn(result,"note") && (!Object.hasOwn(fields,"note") || typeof result.note!=="string" || !result.note.trim() || result.note.length>500))fail("Sprawdź zamówioną odpowiedź.");
    if(Object.hasOwn(result,"sets")){
      if(spec.recordingLevel!==2 || !Array.isArray(result.sets) || result.sets.length>100)fail("Zapis serii nie jest dostępny dla tego działania.");
      if(result.status==="not_done" && result.sets.length)fail("Opis niewykonania nie może zawierać wykonanych serii.");
      for(const row of result.sets){
        only(row,["kind","confirmed","loadUnit","bandLabel",...numbers]);
        if(!["warmup","working"].includes(row.kind) || row.confirmed!==true)fail("Wybierz rodzaj i potwierdź rzeczywiste wartości każdej serii.");
        const values=Object.keys(row).filter(key=>numbers.has(key));
        if(sourceActorType==="trainer" && (Object.hasOwn(row,"rpe") || Object.hasOwn(row,"rir")) && result.clientEffortTranscribed!==true)fail("Potwierdź, że przepisujesz deklarację wysiłku klienta. Własną ocenę zapisz osobno.");
        if(!values.length && !Object.hasOwn(row,"bandLabel") && row.loadUnit!=="bodyweight")fail("Pusta seria nie jest wykonaniem.");
        for(const key of values){
          const value=row[key];
          if(!Object.hasOwn(fields,key) || typeof value!=="number" || !Number.isFinite(value) || value<0 || value>1000000
            || (["repetitions","rir"].includes(key) && !Number.isInteger(value)) || (key==="rpe" && value>10))fail("Sprawdź wartości zamówionych parametrów.");
        }
        if(row.loadUnit==="band_label"){
          if(Object.hasOwn(row,"load") || !Object.hasOwn(fields,"load") || typeof row.bandLabel!=="string" || row.bandLabel.trim().length<1 || row.bandLabel.length>80)fail("Opisz opór gumy bez wartości w kilogramach.");
        }else if(row.loadUnit==="bodyweight"){
          if(!Object.hasOwn(fields,"load") || Object.hasOwn(row,"bandLabel"))fail("Masa ciała wymaga uzgodnionego zapisu obciążenia.");
        }else if(Object.hasOwn(row,"bandLabel") || Object.hasOwn(row,"load")!==Object.hasOwn(row,"loadUnit") || (Object.hasOwn(row,"loadUnit") && !["kg","lb"].includes(row.loadUnit)))fail("Podaj jednostkę obciążenia.");
      }
    }
  }
  return structuredClone(payload);
}

export function executionComparison(execution) {
  const snapshot=execution.instruction_snapshot || {},payload=execution.latest_payload || execution.checkpoints?.at(-1)?.payload || {};
  return (payload.items || []).map(result=>{
    const item=snapshot.items?.find(row=>row.id===result.itemId),spec=item?.training_spec || {};
    const variant=result.variant==="standard"?null:spec.variants?.[result.variant];
    return {itemId:result.itemId,name:item?.name,variant:result.variant,
      prescribedExerciseId:spec.exerciseSnapshot?.id || item?.exercise_id,
      performedExerciseId:variant?.exerciseSnapshot?.id || variant?.exerciseId || spec.exerciseSnapshot?.id || item?.exercise_id,
      plannedSets:structuredClone(variant?.plannedSets || spec.plannedSets || []),
      actualSets:Object.hasOwn(result,"sets")?structuredClone(result.sets):null,
      status:result.status,sourceActorType:execution.source_actor_type,releaseVersion:execution.release_version};
  });
}

// A display-only match. No prior value is used as an input default or a prescription.
export function comparableIdentity(item,variant="standard") {
  const spec=item?.training_spec || item?.trainingSpec || {},chosen=variant==="standard"?null:spec.variants?.[variant];
  if(variant!=="standard" && !chosen)return null;
  const exercise=chosen?(chosen.exerciseId?chosen.exerciseSnapshot:spec.exerciseSnapshot):spec.exerciseSnapshot;
  const revToken=exercise?.contentSha256 || exercise?.contentHash || exercise?.sourceUpdatedAt;
  if(!exercise?.id || (!revToken && exercise.contentRevision==null))return null;
  const cue=chosen?(chosen.clientCue || (chosen.inheritBaseCue===true?item.client_cue || item.clientCue || "":"")):(item.client_cue || item.clientCue || "");
  return JSON.stringify([exercise.id,exercise.contentRevision ?? "",revToken ?? "",variant,
    chosen?chosen.instruction || exercise.instruction || "":exercise.instruction || "",
    cue,chosen?chosen.stopCriteria || "":item.stop_criteria || item.stopCriteria || ""]);
}
export function previousComparable(history,item,{variant="standard",clientId,executionId,before}={}) {
  const identity=comparableIdentity(item,variant),cutoff=Date.parse(before);
  if(!identity || !clientId || !Number.isFinite(cutoff))return null;
  const rows=Array.isArray(history)?history:history?.executions || [];
  const matches=[];
  for(const execution of rows){
    const snapshot=execution.instruction_snapshot || execution.snapshot || {};
    const payload=execution.latest_payload || execution.checkpoints?.at(-1)?.payload;
    if(execution.id===executionId || (execution.client_id && execution.client_id!==clientId) || (snapshot.plan?.client_id && snapshot.plan.client_id!==clientId))continue;
    if(!["completed","stopped"].includes(execution.status))continue;
    const at=Date.parse(payload?.occurredAt),started=Date.parse(execution.started_at || execution.startedAt);
    if(!Number.isFinite(at) || (Number.isFinite(started) && started>=cutoff) || at>=cutoff)continue;
    const candidates=(payload.items || []).filter(result=>{
      const previous=snapshot.items?.find(row=>row.id===result.itemId);
      return previous && result.variant===variant && result.status!=="not_done" && comparableIdentity(previous,result.variant)===identity
        && Array.isArray(result.sets) && result.sets.length && result.sets.every(row=>row.confirmed===true && (Object.keys(row).some(key=>numbers.has(key) && typeof row[key]==="number" && Number.isFinite(row[key])) || row.loadUnit==="bodyweight" || (row.loadUnit==="band_label" && typeof row.bandLabel==="string" && row.bandLabel.trim())));
    });
    if(candidates.length!==1)continue;
    const chosenResult=candidates[0],previous=snapshot.items.find(row=>row.id===chosenResult.itemId);
    const spec=previous.training_spec || previous.trainingSpec,chosen=variant==="standard"?null:spec.variants[variant];
    const exercise=chosen?(chosen.exerciseId?chosen.exerciseSnapshot:spec.exerciseSnapshot):spec.exerciseSnapshot;
    matches.push({executionId:execution.id,revision:execution.revision,occurredAt:payload.occurredAt,status:chosenResult.status,executionStatus:execution.status,sourceActorType:execution.source_actor_type,releaseVersion:execution.release_version,
      exerciseId:exercise.id,exerciseName:previous.name || exercise.clientName || exercise.name,
      variant,variantLabel:chosen?.label || ({standard:"Ustalony standard",short:"Skrócony",substitute:"Zastępczy",minimum:"Minimalny"})[variant] || "Wariant niezapisany",sets:structuredClone(chosenResult.sets),actualSets:structuredClone(chosenResult.sets),at});
  }
  matches.sort((a,b)=>b.at-a.at || String(b.executionId).localeCompare(String(a.executionId)));
  if(!matches.length || (matches.length>1 && matches[0].at===matches[1].at))return null;
  const {at,...result}=matches[0];return result;
}
export function previousExerciseExecution(history,current,item,variantKey="standard") {
  return previousComparable(history,item,{variant:variantKey,clientId:current?.instruction_snapshot?.plan?.client_id || current?.client_id,executionId:current?.id,before:current?.started_at});
}
