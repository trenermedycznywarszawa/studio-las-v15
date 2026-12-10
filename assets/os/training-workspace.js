import { TrainingApi } from "./training-api.js";
import { TrainingExecutionController } from "./training-controller.js";
import { create, button, field, clear, panel, detailsForm, statusBox, trackFormEdits, confirmFormNavigation } from "./ui/common.js";
import { trainingEditor } from "./ui/training-editor.js";
import { executionForm, trainingHistory } from "./ui/training-execution.js";
import { libraryReviewPanel } from "./ui/training-library-review.js";
import { valueOf, variantLabelOf, renderAuthorizedVariantContent } from "./ui/training-fields.js";
import { trainingQuestion } from "./ui/training-question.js";
import { trainingUnitContext } from "./training-format.js";

const contexts=new WeakMap();
const rows=response=>Array.isArray(response)?response:response?.executions || [];
const missingContract=error=>Number(error.status)===404 && ["PGRST202","42883"].includes(error.details?.code);
function unitPreview(program,unit,context,client) {
  const body=create("div");
  const items=(program.items || []).filter(item=>item.training_spec?.unitId===unit.id);
  for(const item of items){
    const spec=item.training_spec || {}, card=create("article",{className:"record"},[create("h4",{text:item.name})]);
    const variantEntries=Object.entries(spec.variants || {});
    const variantOrder=["short","minimum","substitute"];
    variantEntries.sort(([a],[b])=>(variantOrder.indexOf(a)===-1?99:variantOrder.indexOf(a))-(variantOrder.indexOf(b)===-1?99:variantOrder.indexOf(b)));
    if(variantEntries.length){
      card.append(create("p",{className:"muted",text:"Wariant pełny (standardowy)"}));
    }
    renderAuthorizedVariantContent(card,item,{variantKey:"standard",group:spec.group});
    for(const [key,variant] of variantEntries){
      const variantBody=create("div");
      renderAuthorizedVariantContent(variantBody,item,{variantKey:key,variant});
      card.append(detailsForm(variantLabelOf(key,variant),variantBody));
    }
    if(Number(spec.recordingLevel)===0)card.append(create("p",{text:"Bez rejestrowania wykonania."}));
    if(client)card.append(trainingQuestion(context.repository,program.plan,item,context.portalSnapshot));body.append(card);
  }return detailsForm("Zobacz ćwiczenia i ustaloną dawkę",body);
}
function context(root,repository) {
  const previous=contexts.get(root);previous?.controller?.dispose();
  const value={api:new TrainingApi(repository),repository,live:()=>contexts.get(root)===value};contexts.set(root,value);return value;
}
function decisionForm(api,clientId,execution,afterSave,onCancel) {
  const form=create("form",{className:"form-grid"},[field("Interpretacja trenera","interpretation","textarea",{required:true,maxlength:1000}),field("Następna świadoma decyzja","decision","textarea",{required:true,maxlength:1000}),button("Zapisz decyzję do tej rewizji wykonania",{type:"submit"})]);
  const feedback=statusBox(""), guard=trackFormEdits(form);form.append(feedback);let pending=null,busy=false;
  form.addEventListener("submit",async event=>{event.preventDefault();if(busy || (!pending && !form.reportValidity()))return;
    pending ||= {id:crypto.randomUUID(),interpretation:valueOf(form,"interpretation"),decision:valueOf(form,"decision")};
    busy=true;form.querySelectorAll("input,textarea,button").forEach(control=>{control.disabled=true;});
    try{guard.status("saving");await api.decision(clientId,execution.id,execution.revision,pending.interpretation,pending.decision,pending.id);pending=null;guard.saved();feedback.textContent="Zapisano osobną interpretację i decyzję. Program nie został zmieniony ani opublikowany.";await afterSave();}
    catch(error){
      const status=Number(error.status || 0),unknown=!status || status>=500 || [408,429].includes(status);
      if(!unknown)pending=null;
      guard.status(unknown?"uncertain":"idle");feedback.textContent=unknown?"Nie potwierdzono zapisu decyzji. Ponów tę samą próbę.":"Nie zapisano decyzji. Sprawdź dostęp i dokładną rewizję wykonania.";
      form.querySelectorAll("input,textarea").forEach(control=>{control.disabled=unknown;});
      form.querySelector("button").textContent=unknown?"Ponów tę samą decyzję":"Zapisz decyzję do tej rewizji wykonania";
    }finally{busy=false;form.querySelector("button").disabled=false;}
  });form.append(button("Anuluj",{onclick:()=>{if(!busy && confirmFormNavigation(form.parentElement || form))onCancel();}}));return form;
}
function executionWorkspace(context,host,program,history,{client,clientId,sessions=[],onConfirmQualification=null}) {
  const {api,repository}=context;let stored=rows(history), hasMore=stored.length>=50, selection=null,historyOpen=false;
  const content=create("div");host.append(content);
  const refresh=async()=>{stored=rows(await api.history(clientId));hasMore=stored.length>=50;if(context.live() && host.isConnected)render();};
  const loadMore=async()=>{
    const last=stored.at(-1);if(!last)return;
    const older=rows(await api.historyPage(clientId,{startedAt:last.started_at,id:last.id}));
    const seen=new Set(stored.map(row=>row.id));
    for(const row of older)if(!seen.has(row.id))stored.push(row);
    hasMore=older.length>=50;if(context.live() && host.isConnected)render();
  };
  const controller=new TrainingExecutionController(api,()=>{if(context.live() && host.isConnected)render();});context.controller=controller;
  const render=()=>{
    clear(content);
    if(controller.accessDenied){content.append(statusBox("Nie można potwierdzić dostępu. Zaloguj się ponownie.","error"));return;}
    if(controller.error)content.append(statusBox(controller.error,"error"));
    if(controller.execution){
      const historyOnly=Boolean(program?.guidanceStoppedByQualification || program?.guidanceRequiresTrainerConfirmation || program?.plan?.status!=="active");
      content.append(executionForm(controller,program,{repository,client,portalSnapshot:context.portalSnapshot,history:stored,clientId,historyOnly,onSaved:refresh}));
      if(!controller.pending && !controller.saving)content.append(button("Wróć do jednostek i historii",{onclick:()=>{if(confirmFormNavigation(content)){controller.execution=null;render();}}}));
    }else{
      const current=program.plan,units=current?.training_units || [];
      if(program?.guidanceStoppedByQualification)content.append(statusBox("Bieżące prowadzenie jest wstrzymane do czasu aktualizacji kwalifikacji u trenera. Dotychczasowa historia i korekty faktów pozostają dostępne."));
      if(program?.guidanceRequiresTrainerConfirmation){
        content.append(statusBox("Po nowej decyzji START aktywny program wymaga świadomego potwierdzenia aktualności przez trenera. Dotychczasowa historia i korekty faktów pozostają dostępne."));
        if(!client && current?.id){
          content.append(button("Potwierdź dalszą aktualność programu",{className:"button primary",onclick:async()=>{
            if(!confirmFormNavigation(content))return;
            try{await api.confirmQualification(current.id,current.release_version ?? null);if(onConfirmQualification)await onConfirmQualification();}
            catch{controller.error="Nie udało się potwierdzić aktualności programu.";render();}
          }}));
        }
      }
      if(!program?.guidanceStoppedByQualification && !program?.guidanceRequiresTrainerConfirmation && current?.status==="active" && current.published_at && units.length){
        const sessionField=!client?field("Powiązana sesja w studiu (opcjonalna)","sessionId","select",{options:[{value:"",label:"Samodzielny trening / bez sesji"},...sessions.map(session=>({value:session.id,label:String(session.session_date || session.date || session.created_at).slice(0,10)}))]}):null;
        if(sessionField)content.append(sessionField);
        for(const unit of units){
          const records=(program.items || []).some(item=>item.training_spec?.unitId===unit.id && Number(item.training_spec.recordingLevel)>0);
          const resumable=client && !controller.startAttempt && current.client_id && stored.find(execution=>
            execution.status==="in_progress" && execution.client_id===current.client_id && execution.home_plan_id===current.id &&
            execution.unit_id===unit.id && execution.release_version===current.release_version && execution.source_actor_type==="client");
          content.append(create("article",{className:"record training-unit",'data-setting':unit.setting},[create("h3",{text:unit.label}),create("p",{className:"training-unit-context",text:trainingUnitContext(unit)}),create("p",{text:unit.when || ""}),
            client && unit.executionContext==="coached"?create("p",{className:"muted",text:"Ta jednostka jest przeznaczona do pracy z trenerem. Nie wykonuj jej samodzielnie w domu."}):null,
            unitPreview(program,unit,context,client),
            records?button(resumable?"Kontynuuj trening":controller.startAttempt?.unitId===unit.id?"Potwierdź tę samą próbę rozpoczęcia":client && unit.executionContext==="coached"?"Zapisz wykonanie ze spotkania z trenerem":"Zapisz wykonanie",{className:resumable?"button primary":"button",disabled:controller.saving || (controller.startAttempt && controller.startAttempt.unitId!==unit.id),onclick:()=>{if(confirmFormNavigation(content))return resumable?controller.resume(resumable):controller.start(current.id,unit.id,sessionField?valueOf(sessionField,"sessionId") || null:null);}}):null]));
        }
      }
    }
    const historyBody=create("div",{className:"training-history-content"},[button("Odśwież historię",{onclick:()=>{if(confirmFormNavigation(content))return refresh().catch(()=>{controller.error="Nie udało się odczytać historii.";render();});}}),
      trainingHistory(stored,{client,onResume:execution=>{if(confirmFormNavigation(content))controller.resume(execution);},canResume:execution=>client || ["trainer","trainer_recorded_execution"].includes(execution.source_actor_type),onDecision:client?null:execution=>{if(confirmFormNavigation(content)){selection=execution;historyOpen=true;render();}},decisionEditor:execution=>!client && selection?.id===execution.id?decisionForm(api,clientId,execution,async()=>{selection=null;await refresh();},()=>{selection=null;render();}):null})]);
    if(hasMore)historyBody.append(button("Wczytaj starszą historię",{onclick:()=>loadMore().catch(()=>{controller.error="Nie udało się wczytać starszej historii.";render();})}));
    if(!stored.length)historyBody.append(create("p",{text:"Brak zapisów wykonania. Nie oznacza to niewykonania treningu."}));
    const historyDetails=detailsForm("Historia wykonania",historyBody);historyDetails.open=historyOpen;historyDetails.addEventListener("toggle",()=>{historyOpen=historyDetails.open;});content.append(historyDetails);
  };render();return controller;
}
export function mountTrainerTraining(root,state,withWrite,reloadWorkspace) {
  if(!state.repository?.auth || state.loading || state.loadError || state.trainerAttentionView || state.workspace?.client?.id!==state.activeClientId)return;
  const parent=root.querySelector("#trainer-guidance");if(!parent)return;
  const ctx=context(root,state.repository), body=create("div"), wrapper=detailsForm("Jednostki treningowe i wspólna historia",body);wrapper.id="trainer-training";parent.append(wrapper);
  body.append(libraryReviewPanel(ctx.api));
  const plans=state.workspace.homePlans || [];
  const choose=field("Wersja Guidance","trainingPlanId","select",{options:[{value:"",label:"Wybierz istniejącą wersję"},...plans.map(plan=>({value:plan.id,label:`${plan.title || "Wskazówka"} · ${plan.status==="draft"?"szkic":"historia / publikacja"}`}))]});
  const view=create("div");body.append(choose,view);let readVersion=0,lastPlanId="";
  choose.addEventListener("change",async()=>{
    if(!confirmFormNavigation(view)){choose.querySelector("select").value=lastPlanId;return;}
    const version=++readVersion,planId=valueOf(choose,"trainingPlanId");clear(view);if(!planId)return;
    lastPlanId=planId;
    try{
      const [program,history]=await Promise.all([ctx.api.program(planId),ctx.api.history(state.activeClientId)]);
      if(!ctx.live() || !view.isConnected || version!==readVersion)return;
      if(program.plan.status==="draft" && !program.plan.approved_at)view.append(trainingEditor(program,ctx.api,async()=>{await reloadWorkspace();}));
      else view.append(create("p",{className:"muted",text:"Ta wersja ma zamrożoną treść. Zmianę przygotuj przez utworzenie nowego szkicu Guidance."}));
      executionWorkspace(ctx,view,program,history,{client:false,clientId:state.activeClientId,sessions:state.workspace.sessions || [],onConfirmQualification:async()=>{await reloadWorkspace();}});
    }catch(error){if(ctx.live() && version===readVersion)view.append(statusBox(missingContract(error)?"Jednostki treningowe nie są jeszcze dostępne w tym środowisku.":"Nie udało się odczytać programu. Sprawdź dostęp i odśwież widok.","error"));}
  });
  const active=plans.find(plan=>plan.status==="active");
  if(active){choose.querySelector("select").value=active.id;choose.dispatchEvent(new Event("change"));}
}
export async function mountClientTraining(root,state) {
  if(!state.repository?.auth || !state.clientPortal?.snapshot || state.clientPortal.accessClosed)return;
  const main=root.querySelector(".client-workspace");if(!main)return;
  const ctx=context(root,state.repository),host=panel("Twój trening",create("div"));
  host.dataset.clientTraining = "";
  ctx.portalSnapshot=state.clientPortal.snapshot;
  try{
    const [program,history]=await Promise.all([ctx.api.current(),ctx.api.history()]);
    if(!ctx.live() || !main.isConnected)return;
    if(!program?.plan?.training_units?.length && !program?.guidanceStoppedByQualification && !program?.guidanceRequiresTrainerConfirmation && !rows(history).length)return;
    const trainingIds=new Set((program?.items || []).map(item=>item.id));
    main.querySelectorAll(".client-contact[data-item-id]").forEach(contact=>{
      if(trainingIds.has(contact.dataset.itemId))contact.closest(".client-record")?.setAttribute("hidden","");
    });
    main.insertBefore(host,main.firstChild?.nextSibling || null);
    executionWorkspace(ctx,host,program || {plan:null,items:[]},history,{client:true});
  }catch(error){
    if(ctx.live() && main.isConnected && !missingContract(error)){
      host.append(statusBox("Nie udało się wczytać treningu. Wczytaj dane ponownie przed rozpoczęciem.","error"));main.append(host);
    }
  }
}

export function unmountClientTraining(root) {
  const previous = contexts.get(root);
  previous?.controller?.dispose();
  contexts.delete(root);
  root.querySelectorAll("[data-client-training]").forEach(host => host.remove());
}

export function refreshWithTrainingDraft(root,operation) {
  const scope=root.querySelector(".training-execution");
  if(scope && !confirmFormNavigation(scope))return;
  return operation();
}
