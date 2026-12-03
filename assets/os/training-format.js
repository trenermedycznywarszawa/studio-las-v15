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
