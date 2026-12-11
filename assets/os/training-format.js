// Display only: absent data stays absent; historical values never become dose.
const number=value=>typeof value==="number" && Number.isFinite(value);
export const trainingExecutionLabel=value=>({in_progress:"W trakcie zapisu",completed:"Zakończony zapis",stopped:"Przerwane wykonanie"})[value] || "Stan nieokreślony";
export const trainingItemLabel=value=>({done_as_planned:"Zgodnie z ustaleniem",changed_or_partial:"Zmienione lub częściowe wykonanie",stopped:"Przerwane działanie",not_done:"Niewykonane"})[value] || "Brak odpowiedzi";
export function trainingAuthor(type,client=false){return type==="client"?(client?"Twój zapis":"Zapis klienta"):type==="trainer"?"Zapis trenera":"Autor nieokreślony";}
export function trainingDateTime(value){
  const date=value?new Date(value):null;
  return !date || Number.isNaN(date.getTime())?"Brak daty w źródle":new Intl.DateTimeFormat("pl-PL",{dateStyle:"short",timeStyle:"short",timeZone:"Europe/Warsaw"}).format(date);
}
export function formatTrainingDose(sets=[]){
 return (Array.isArray(sets)?sets:[]).map((set,index)=>{
  const parts=[];
  if(number(set.repetitions))parts.push(`Powtórzenia: ${set.repetitions}`);
  if(number(set.repetitionsMin)||number(set.repetitionsMax)){
   const min=set.repetitionsMin,max=set.repetitionsMax;
   parts.push(number(min)&&number(max)?`${min===max?min:`${min}–${max}`} powt.`:number(min)?`od ${min} powt.`:`do ${max} powt.`);
  }
  if(set.loadUnit==="bodyweight")parts.push(`Masa ciała${number(set.load)?` (historyczny zapis liczbowy: ${set.load})`:""}`);
  else if(set.loadUnit==="band_label" && typeof set.bandLabel==="string" && set.bandLabel.trim())parts.push(`Opór gumy: ${set.bandLabel}`);
  else if(number(set.load))parts.push(`Obciążenie: ${set.load} ${["kg","lb"].includes(set.loadUnit)?set.loadUnit:"(jednostki nie zapisano)"}`);
  else parts.push("Brak określonego obciążenia");
  for(const [key,label] of Object.entries({durationSeconds:"Czas (s)",distanceM:"Dystans (m)",restSeconds:"Przerwa (s)",rpe:"RPE klienta",rir:"RIR klienta"}))if(number(set[key]))parts.push(`${label}: ${set[key]}`);
  return `${index+1}. ${set.kind==="warmup"?"Seria rozgrzewkowa":set.kind==="working"?"Seria robocza":"Seria"}: ${parts.join(", ")}`;
 }).join("\n") || "Dawka w indywidualnej instrukcji";
}
export function trainingUnitContext(unit){
 const place={home:"W domu",studio:"W studiu",gym:"Na siłowni",outdoors:"Na zewnątrz"}[unit?.setting] || "Miejsce według ustalenia";
 return `${place} · ${unit?.executionContext==="coached"?"z trenerem — podczas spotkania":"samodzielnie według instrukcji"}`;
}

const isPlainObject=value=>Boolean(value) && typeof value==="object" && !Array.isArray(value);
const CHECKPOINT_STATUS_LABELS=Object.freeze({
 in_progress:"w trakcie zapisu",
 completed:"zakończony zapis",
 stopped:"przerwane wykonanie"
});
const CHECKPOINT_ITEM_STATUS_LABELS=Object.freeze({
 done_as_planned:"zgodnie z ustaleniem",
 changed_or_partial:"zmienione lub częściowe wykonanie",
 stopped:"przerwane działanie",
 not_done:"niewykonane"
});
const CHECKPOINT_VARIANT_LABELS=Object.freeze({
 standard:"ustalony standard",
 short:"wariant skrócony",
 minimum:"wariant minimalny",
 substitute:"wariant zastępczy"
});

function formatCheckpointSetSummary(set,index){
 if(!isPlainObject(set))return `${index+1}. seria (nieznany układ parametrów)`;
 const kind=set.kind==="warmup"?"seria rozgrzewkowa":set.kind==="working"?"seria robocza":"seria";
 const parts=[];
 if(number(set.repetitions))parts.push(`${set.repetitions} powt.`);
 if(set.loadUnit==="bodyweight")parts.push(`masa ciała${number(set.load)?` (${set.load})`:""}`);
 else if(set.loadUnit==="band_label" && typeof set.bandLabel==="string" && set.bandLabel.trim())parts.push(`opór gumy: ${set.bandLabel.trim()}`);
 else if(number(set.load))parts.push(`${set.load} ${["kg","lb"].includes(set.loadUnit)?set.loadUnit:"(jednostka nieokreślona)"}`);
 if(number(set.durationSeconds))parts.push(`czas ${set.durationSeconds} s`);
 if(number(set.distanceM))parts.push(`dystans ${set.distanceM} m`);
 if(number(set.restSeconds))parts.push(`przerwa ${set.restSeconds} s`);
 if(number(set.rpe))parts.push(`RPE klienta ${set.rpe}`);
 if(number(set.rir))parts.push(`RIR klienta ${set.rir}`);
 return `${index+1}. ${kind}${parts.length?`: ${parts.join(", ")}`:" (bez parametrów liczbowych)"}`;
}

function validOccurredDateTime(value){
 if(typeof value!=="string" || !value.trim())return null;
 const parsed=Date.parse(value);
 return Number.isFinite(parsed)?trainingDateTime(value):null;
}

export function formatTrainingCheckpointSummary(row,workspace={}){
 const payload=isPlainObject(row?.payload)?row.payload:null;
 const rawStatus=typeof payload?.status==="string"?payload.status:(typeof row?.status==="string"?row.status:null);
 const statusLabel=Object.hasOwn(CHECKPOINT_STATUS_LABELS,rawStatus)?CHECKPOINT_STATUS_LABELS[rawStatus]:null;
 const eventKind=row?.kind==="correction"?"Korekta zapisu wykonania":"Zapis wykonania treningu";
 const eventHeader=statusLabel?`${eventKind} (${statusLabel})`:eventKind;
 const revisionText=Number.isInteger(row?.revision)?`rewizja ${row.revision}`:null;
 const occurredText=validOccurredDateTime(payload?.occurredAt);

 const itemsById=new Map((Array.isArray(workspace?.homePlanItems)?workspace.homePlanItems:[]).map(item=>[item.id,item]));
 const unitsById=new Map((Array.isArray(workspace?.homePlans)?workspace.homePlans:[]).flatMap(plan=>Array.isArray(plan?.training_units)?plan.training_units.map(unit=>[unit.id,unit]):[]));
 const rawItems=Array.isArray(payload?.items)?payload.items:null;
 const resolvedUnitLabels=new Set();
 if(rawItems){
  for(const entry of rawItems){
   if(!isPlainObject(entry) || typeof entry.itemId!=="string")continue;
   const planItem=itemsById.get(entry.itemId);
   const unitId=planItem?.training_spec?.unitId || planItem?.trainingSpec?.unitId;
   const unitLabel=unitId?unitsById.get(unitId)?.label:null;
   if(typeof unitLabel==="string" && unitLabel.trim())resolvedUnitLabels.add(unitLabel.trim());
  }
 }
 const headerParts=[eventHeader,revisionText,occurredText?`wykonano ${occurredText}`:null,resolvedUnitLabels.size===1?`jednostka: ${[...resolvedUnitLabels][0]}`:null].filter(Boolean);
 const lines=[headerParts.join(" · ")];

 if(!payload){
  lines.push("Szczegóły pozycji niedostępne w znanym formacie.");
  return lines.join("\n");
 }
 if(!rawItems){
  lines.push("Brak szczegółowych pozycji ćwiczeń w tym zapisie.");
  return lines.join("\n");
 }
 if(!rawItems.length){
  lines.push("Brak zapisanych pozycji w tym wpisie.");
  return lines.join("\n");
 }

 for(const entry of rawItems){
  if(!isPlainObject(entry)){
   lines.push("Pozycja wykonania w nierozpoznanym układzie pominięta.");
   continue;
  }
  const planItem=typeof entry.itemId==="string"?itemsById.get(entry.itemId) || null:null;
  const itemUnitId=planItem?.training_spec?.unitId || planItem?.trainingSpec?.unitId;
  const itemUnitLabel=itemUnitId?unitsById.get(itemUnitId)?.label:null;
  const hasKnownStatus=typeof entry.status==="string" && entry.status.trim();
  const statusText=hasKnownStatus?(Object.hasOwn(CHECKPOINT_ITEM_STATUS_LABELS,entry.status)?CHECKPOINT_ITEM_STATUS_LABELS[entry.status]:"stan nieokreślony"):null;
  const hasVariant=typeof entry.variant==="string" && entry.variant.trim();
  const variantLabel=hasVariant?(planItem?.training_spec?.variants?.[entry.variant]?.label || CHECKPOINT_VARIANT_LABELS[entry.variant] || "uzgodniony wariant"):null;
  const setsText=Array.isArray(entry.sets) && entry.sets.length?entry.sets.map(formatCheckpointSetSummary).join("; "):null;
  const noteText=typeof entry.note==="string" && entry.note.trim()?entry.note.trim():null;
  const effortText=entry.clientEffortTranscribed===true?"RPE/RIR z deklaracji klienta":null;
  const hasWhitelistedContent=Boolean(planItem?.name || variantLabel || statusText || setsText || noteText || effortText);
  if(!hasWhitelistedContent){
   lines.push("Pozycja wykonania — brak rozpoznanych pól szczegółowych.");
   continue;
  }
  const title=planItem?.name || "Pozycja wykonania";
  const prefix=[title,resolvedUnitLabels.size>1 && itemUnitLabel?`[${itemUnitLabel}]`:null,variantLabel?`(${variantLabel})`:null].filter(Boolean).join(" ");
  const itemParts=[statusText?`${prefix} — ${statusText}`:prefix,setsText,noteText?`Obserwacja klienta: ${noteText}`:null,effortText].filter(Boolean);
  lines.push(itemParts.join(" · "));
 }
 return lines.join("\n");
}
