import { create, button, field, clear, statusBox, trackFormEdits } from "./common.js";
import { parameterLabels, setRow, doseText, valueOf } from "./training-fields.js";
import { previousComparable } from "../training-domain.js";
import { trainingQuestion } from "./training-question.js";
import { trainingDateTime, trainingAuthor, trainingExecutionLabel, trainingItemLabel } from "../training-format.js";

const executionLabels={in_progress:"W trakcie",completed:"Zakończony zapis",stopped:"Przerwany"};
const itemLabels={done_as_planned:"Zgodnie z planem",changed_or_partial:"Zmienione lub częściowo",stopped:"Przerwane",not_done:"Niewykonane"};
export const checkpointOf=execution=>execution.latest_payload || execution.checkpoints?.at(-1)?.payload || {};
export const snapshotOf=execution=>execution.instruction_snapshot || execution.snapshot || {};
function resultSummary(result,snapshot) {
  const item=snapshot.items?.find(row=>row.id===result.itemId);
  const variant=result.variant && result.variant!=="standard"?item?.training_spec?.variants?.[result.variant]:null;
  const planned=variant?.plannedSets || item?.training_spec?.plannedSets;
  const performed=variant?.exerciseSnapshot;
  const actual=Array.isArray(result.sets)?(result.sets.length?doseText(result.sets):"Brak zapisanych serii"):"Nie zebrano danych serii";
  return create("div",{},[create("strong",{text:item?.name || "Działanie"}),
    create("p",{className:"preserve-lines",text:`Plan:\n${doseText(planned)}\nWykonanie (${itemLabels[result.status] || "brak odpowiedzi"}, wariant ${variant?.label || ({standard:"ustalony standard",short:"skrócony",substitute:"zastępczy",minimum:"minimalny"})[result.variant] || "niezapisany"}):\n${actual}`}),
    result.note?create("p",{text:result.note}):null,
    performed?create("p",{text:`Faktycznie wykonane ćwiczenie: ${performed.clientName || performed.name}`}):null]);
}
export function executionItem(item,previous,repository,plan,client,portalSnapshot,comparison={}) {
  const spec=item.training_spec || item.trainingSpec || {};
  const level=Number(spec.recordingLevel ?? 0), variants=spec.variants || {};
  const card=create("article",{className:"record training-item"},[create("h4",{text:item.name})]);
  const variant=field("Wykonany wariant","variant","select",{value:previous?.variant || "standard",options:[{value:"standard",label:"Ustalony standard"},...Object.keys(variants).map(key=>({value:key,label:variants[key].label || ({short:"Skrócony",substitute:"Zastępczy",minimum:"Minimalny"})[key] || key}))]});
  const instructions=create("div"),prior=create("aside",{className:"training-previous-comparable"});
  const renderInstruction=()=>{
    const selected=valueOf(variant,"variant"),chosen=variants[selected],isVariant=selected!=="standard";clear(instructions);
    const cue=isVariant?(chosen?.clientCue || (chosen?.inheritBaseCue===true?item.client_cue || item.clientCue:"")):(item.client_cue || item.clientCue);
    instructions.append(create("p",{className:"preserve-lines",text:isVariant?(chosen?.instruction || "Brak instrukcji wariantu. Sprawdź ustalenia z trenerem."):(spec.exerciseSnapshot?.instruction || item.client_cue || item.clientCue || "")}),
      ...[cue ? create("p",{className:"preserve-lines",text:`Indywidualna wskazówka: ${cue}`}):null].filter(Boolean),
      create("p",{className:"preserve-lines",text:doseText(isVariant?chosen?.plannedSets:spec.plannedSets)}),
      create("p",{className:"stop-note",text:`Ustalona granica: ${isVariant?(chosen?.stopCriteria || "Brak granicy wariantu. Sprawdź ustalenia z trenerem."):(item.stop_criteria || item.stopCriteria || "")}`}));
    if(spec.group?.label)instructions.prepend(create("p",{text:`Grupa ${spec.group.label} · kolejność ${spec.group.order ?? ""}`}));
    const video=isVariant?(chosen?.videoUrl || (chosen?.exerciseSnapshot?.videoReview==="reviewed" && chosen.exerciseSnapshot?.approvedVideoUrl) || null):(item.video_url || item.videoUrl || (spec.exerciseSnapshot?.videoReview==="reviewed" && spec.exerciseSnapshot?.approvedVideoUrl) || null);
    if(video){try{const url=new URL(video);if(url.protocol==="https:")instructions.append(create("a",{href:url.href,text:"Materiał instruktażowy",target:"_blank",rel:"noopener noreferrer"}));}catch{}}
  };
  const renderPrevious=()=>{
    clear(prior);if(level===0)return;
    const match=previousComparable(comparison.history,item,{...comparison,variant:valueOf(variant,"variant")});
    prior.append(create("h5",{text:"Poprzednie porównywalne wykonanie"}));
    prior.append(create("p",{className:"muted",text:"Dane historyczne, nie zalecenie aktualnej dawki. Zapis może obejmować część treningu."}));
    prior.append(match?create("p",{className:"preserve-lines",text:`${trainingDateTime(match.occurredAt)} · ${match.exerciseName} · ${match.variantLabel}\n${trainingExecutionLabel(match.executionStatus)} · ${trainingItemLabel(match.status)}\n${trainingAuthor(match.sourceActorType,client)} · wersja programu ${match.releaseVersion ?? "niezapisana"} · rewizja ${match.revision ?? 0}\n${doseText(match.actualSets)}`}):create("p",{text:"Brak porównywalnego wykonania z potwierdzonymi seriami we wczytanej historii."}));
  };
  variant.addEventListener("change",()=>{renderInstruction();renderPrevious();});card.append(variant,instructions,prior);renderInstruction();renderPrevious();
  if(level===0){card.append(create("p",{text:"Ta praktyka nie wymaga zapisu wykonania."}));return {node:card,question:client?trainingQuestion(repository,plan,item,portalSnapshot):null,read:()=>null};}
  const status=field("Jak wykonano to działanie?","itemStatus","select",{value:previous?.status || "",options:[{value:"",label:"Brak odpowiedzi"},...Object.entries(itemLabels).map(([value,label])=>({value,label}))]});card.append(status);
  const sets=create("div",{className:"training-sets"});
  const requested=Object.keys(spec.requestedFields || {}), allowed=Object.keys(parameterLabels).filter(key=>requested.includes(key));
  if(level===2){
    for(const row of previous?.sets || [])sets.append(setRow(row,false,allowed));
    card.append(sets,button("Dodaj wykonaną serię",{onclick:()=>sets.append(setRow({},false,allowed))}));
  }
  const note=requested.includes("note")?field("Własna krótka odpowiedź (opcjonalna)","note","textarea",{value:previous?.note || "",maxlength:500}):null;
  if(note)card.append(note);
  const transcription=!client && (requested.includes("rpe") || requested.includes("rir"))
    ?field("Przepisuję deklarację RPE/RIR klienta, a nie własną ocenę","clientEffortTranscribed","checkbox"):null;
  if(transcription){transcription.querySelector("input").checked=previous?.clientEffortTranscribed===true;card.append(transcription);}
  return {node:card,question:client?trainingQuestion(repository,plan,item,portalSnapshot):null,read:()=>{
    const state=valueOf(status,"itemStatus"), text=note?valueOf(note,"note").trim():"";
    if(!state && !sets.children.length && !text)return null;
    if(!state)throw Error("Wybierz opis wykonania dla działania z wpisanymi danymi.");
    return {itemId:item.id,variant:valueOf(variant,"variant"),status:state,
      ...(level===2?{sets:[...sets.children].map(row=>row.read())}:{}),...(text?{note:text}:{}),
      ...(transcription?.querySelector("input").checked?{clientEffortTranscribed:true}:{})};
  }};
}
export function executionForm(controller,program,{repository,client=true,portalSnapshot,history=[],clientId,historyOnly=false,onSaved=()=>{}}={}) {
  const host=create("div",{className:"training-execution"});
  const execution=controller.execution, snapshot=snapshotOf(execution);
  const plan=snapshot.plan || program.plan, items=snapshot.items || program.items || [];
  const unitId=execution.unit_id || execution.unitId;
  const unit=(plan.training_units || plan.trainingUnits || []).find(row=>row.id===unitId);
  const own=controller.pending?.payload || controller.draftPayload || checkpointOf(execution);
  host.append(create("h3",{text:unit?.label || "Wykonanie jednostki"}),create("p",{text:`Wersja programu ${execution.release_version || plan.release_version || ""} · rewizja zapisu ${execution.revision || 0}`}),create("p",{className:"muted",text:"Plan i wcześniejsze wykonania są informacją. Wpisz i potwierdź to, co rzeczywiście wykonano. Możesz zapisać część lub przerwać."}));
  if(plan.id!==program.plan?.id || program.plan?.status!=="active")host.append(statusBox("Zapis historycznej wersji programu. Ten formularz służy uzupełnieniu lub korekcie historii, a instrukcje pochodzą z wcześniejszej wersji. Przed kolejnym treningiem sprawdź aktualny program."));
  const form=create("form",{className:"training-execution-form"});
  const selected=items.filter(item=>(item.training_spec?.unitId || item.trainingSpec?.unitId || item.unit_id)===unitId);
  const cards=selected.map(item=>executionItem(item,own.items?.find(row=>row.itemId===item.id),repository,plan,client,portalSnapshot,{history,clientId:clientId || plan.client_id,executionId:execution.id,before:execution.started_at || execution.startedAt}));
  form.append(...cards.map(card=>card.node));
  const timestamp=field("Data i czas wykonania","occurredAt","datetime-local",{required:true});
  const instant=new Date(own.occurredAt || new Date());
  timestamp.querySelector("input").value=new Date(instant.getTime()-instant.getTimezoneOffset()*60000).toISOString().slice(0,16);
  form.prepend(timestamp);
  const reason=field("Powód korekty (dla korekty historii)","correctionReason","textarea",{maxlength:500});
  const correcting=historyOnly || ["completed","stopped"].includes(execution.status);
  if(correcting)form.append(reason);
  const feedback=statusBox(controller.error || (controller.lastSavedStatus==="in_progress"?"Zapisano część wykonania. Możesz kontynuować później.":controller.lastSavedStatus?"Zapisano wykonanie. Wcześniejsze zapisy pozostają w historii.":"")), actions=create("div",{className:"form-actions"});
  form.addEventListener("input",()=>{if(controller.lastSavedStatus && !controller.error){controller.lastSavedStatus=null;feedback.textContent="";}});
  let guard;
  const save=async status=>{
    if(!form.reportValidity() || controller.pending || controller.saving)return;
    try{
      const payload={status,occurredAt:new Date(valueOf(timestamp,"occurredAt")).toISOString(),items:cards.map(card=>card.read()).filter(Boolean)};
      const correction=correcting?valueOf(reason,"correctionReason").trim():null;
      if(correction==="")throw Error("Podaj powód korekty. Poprzedni zapis zostanie zachowany.");
      guard.status("saving");await controller.save(payload,correction);
      if(!controller.error){guard.saved();feedback.textContent=status==="in_progress"?"Zapisano część wykonania. Możesz kontynuować później.":"Zapisano wykonanie. Wcześniejsze zapisy pozostają w historii.";onSaved();}
      else {guard.status(controller.pending?"uncertain":"idle");feedback.textContent=controller.error;}
    }catch(error){guard.status("idle");feedback.textContent=error.message;}
  };
  if(correcting)actions.append(button("Zapisz korektę (zakończony zapis)",{onclick:()=>save("completed")}),button("Zapisz korektę (zapis przerwania)",{onclick:()=>save("stopped")}));
  else actions.append(button("Zapisz część treningu",{onclick:()=>save("in_progress")}),button("Zakończ zapis",{onclick:()=>save("completed")}),button("Zapisz przerwanie",{onclick:()=>save("stopped")}));
  form.addEventListener("submit",event=>event.preventDefault());form.append(actions,feedback);host.append(form);
  guard=trackFormEdits(form);guard.status(controller.saving?"saving":controller.pending?"uncertain":"idle");
  if(controller.draftPayload && !controller.pending)guard.dirty();
  if(controller.saving || controller.pending)form.querySelectorAll("input,select,textarea,button").forEach(control=>{control.disabled=true;});
  for(let index=0;index<cards.length;index++)if(cards[index].question)host.append(create("section",{},[create("h4",{text:`Pytanie: ${selected[index].name}`}),cards[index].question]));
  if(controller.pending)host.append(button("Ponów ten sam zapis",{onclick:()=>controller.retry()}));
  return host;
}
export function trainingHistory(history,{onResume,onDecision,canResume=()=>true,client=false,decisionEditor}={}) {
  const rows=Array.isArray(history)?history:history?.executions || [];
  return create("div",{className:"training-history"},rows.map(execution=>{
    const payload=checkpointOf(execution),snapshot=snapshotOf(execution);
    const card=create("article",{className:"record"},[create("h4",{text:`${snapshot.plan?.title || "Jednostka"} · ${executionLabels[execution.status] || "Rozpoczęty zapis"}`}),create("p",{text:`${trainingAuthor(execution.source_actor_type || execution.sourceActorType,client)} · ${trainingDateTime(payload.occurredAt || execution.started_at)} · wersja ${execution.release_version || "niezapisana"} · rewizja ${execution.revision || 0}`})]);
    for(const result of payload.items || [])card.append(resultSummary(result,snapshot));
    const prior=(execution.checkpoints || []).filter(checkpoint=>checkpoint.revision<execution.revision);
    if(prior.length)card.append(create("details",{},[create("summary",{text:`Wcześniejsze zapisy (${prior.length})`}),
      ...prior.map(checkpoint=>create("article",{className:"record"},[
        create("h5",{text:`Rewizja ${checkpoint.revision} · ${checkpoint.kind==="correction"?"korekta":"zapis wykonania"}`}),
        create("p",{text:trainingDateTime(checkpoint.recorded_at)}),
        checkpoint.reason?create("p",{text:`Powód korekty: ${checkpoint.reason}`}):null,
        ...(checkpoint.payload?.items || []).map(result=>resultSummary(result,snapshot))]))]));
    const latest=(execution.checkpoints || []).at(-1);
    if(latest?.reason)card.append(create("p",{text:`Powód ostatniej korekty: ${latest.reason}`}));
    if(onResume && canResume(execution))card.append(button(execution.status==="in_progress"?"Kontynuuj zapis":"Popraw zapis",{onclick:()=>onResume(execution)}));
    if(onDecision && execution.revision>0)card.append(button("Zapisz interpretację i następną decyzję",{onclick:()=>onDecision(execution)}));
    if(decisionEditor)card.append(...[decisionEditor(execution)].filter(Boolean));
    if(onDecision)for(const decision of execution.decisions || [])card.append(create("section",{className:"training-decision-history"},[
      create("h5",{text:`Znaczenie i decyzja trenera · rewizja wykonania ${decision.checkpoint_revision}`}),
      create("p",{className:"preserve-lines",text:`Interpretacja trenera: ${decision.interpretation}`}),
      create("p",{className:"preserve-lines",text:`Decyzja: ${decision.decision}`}),
      create("p",{className:"muted",text:trainingDateTime(decision.created_at)})]));
    return card;
  }));
}
