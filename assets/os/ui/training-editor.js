import { create, field, button, statusBox, trackFormEdits } from "./common.js";
import { setRow, valueOf, doseText, parameterLabels } from "./training-fields.js";

const id=()=>crypto.randomUUID();
const input=(scope,name)=>valueOf(scope,name).trim();
export function trainingEditor(program,api,onSave) {
  const {plan}=program, items=program.items || [], form=create("form",{className:"training-editor"});
  const editable=plan.status==="draft" && !plan.approved_at;
  form.append(create("p",{text:"Jednostki należą do tego samego szkicu Guidance. Zapis nie zatwierdza ani nie publikuje programu."}));
  const units=create("div",{className:"training-units-editor"}), feedback=statusBox("");
  const itemViews=[],removedIds=new Set();let guard;
  const unitRows=()=>[...units.children];
  const refreshMoves=()=>{for(const view of itemViews.filter(view=>view.node.parentElement)){
    const select=view.move.querySelector("select");select.replaceChildren(create("option",{value:"",text:"Wybierz inną jednostkę"}),
      ...unitRows().filter(row=>row.unit.id!==view.unitId).map(row=>create("option",{value:row.unit.id,text:input(row,"unitLabel") || "Jednostka bez nazwy"})));
  }};
  const moveItemTo=(view,targetNode)=>{
    if(!targetNode)return;
    targetNode.unit.itemHost.append(view.node);view.unitId=targetNode.unit.id;
    guard?.dirty();refreshMoves();
    feedback.textContent="Przeniesiono ćwiczenie. Sprawdź jego indywidualny kontekst i częstotliwość przed zapisem.";
  };
  const addItem=(unit,exercise,existing=null)=>{
    const spec=existing?.training_spec || {}, itemId=existing?.id || id();
    const snap=spec.exerciseSnapshot || {};
    const canUseBaseVideo=Boolean((exercise.video_review_status==="reviewed" && exercise.rights_status==="confirmed" && exercise.approved_video_url) || (existing?.video_url && snap.videoReview==="reviewed" && snap.rightsStatus==="confirmed"));
    const card=create("fieldset",{className:"training-item-editor"},[create("legend",{text:exercise.client_name || exercise.name || existing?.name || "Ćwiczenie"}),
      field("Nazwa dla klienta","name","text",{value:existing?.name || exercise.client_name || exercise.name,required:true}),
      create("p",{className:"preserve-lines",text:`Instrukcja bazowa: ${exercise.client_instruction || exercise.instruction || snap.instruction || "Brak zatwierdzonej instrukcji"}`}),
      field("Indywidualna wskazówka i cel","clientCue","textarea",{value:existing?.client_cue || "",required:true,maxlength:1000}),
      field("Uzgodniona granica ograniczenia lub przerwania","stopCriteria","textarea",{value:existing?.stop_criteria || "",required:true,maxlength:1000}),
      field("Poziom zapisu","recordingLevel","select",{value:spec.recordingLevel ?? 0,options:[{value:0,label:"0 — bez zapisu"},{value:1,label:"1 — minimalna odpowiedź"},{value:2,label:"2 — dziennik serii"}]}),
      field("Kiedy — indywidualny kontekst","frequency","text",{value:existing?.frequency || unit.when || ""}),
      field("Grupa (np. A1 / A2), opcjonalnie","groupLabel","text",{value:spec.group?.label || ""}),
      field("Kolejność w grupie","groupOrder","number",{value:spec.group?.order,min:0})]);
    const useVideoField=canUseBaseVideo?field("Dołącz zatwierdzony film instruktażowy","useVideo","checkbox"):null;
    if(useVideoField){useVideoField.querySelector("input").checked=Boolean(existing?.video_url);card.append(useVideoField);}
    else card.append(create("p",{className:"muted",text:"Brak zatwierdzonego filmu z potwierdzonymi prawami — działa sama zatwierdzona instrukcja tekstowa."}));
    const planned=create("div",{className:"training-planned-sets"});
    for(const row of spec.plannedSets || [])planned.append(setRow(row,true));
    card.append(planned,button("Dodaj planowaną serię",{onclick:()=>planned.append(setRow({},true))}));
    const purpose=field("Dlaczego te dane mają zmienić decyzję?","recordingPurpose","text",{value:Object.values(spec.requestedFields || {})[0] || "",maxlength:300});card.append(purpose);
    const choices=create("div",{className:"training-field-choices"});
    for(const [name,label] of Object.entries({...parameterLabels,note:"Krótka odpowiedź"})){
      const option=field(`Zbieraj: ${label}`,`collect_${name}`,"checkbox");option.dataset.parameter=name;option.querySelector("input").checked=Object.hasOwn(spec.requestedFields || {},name);choices.append(option);
    }card.append(choices);
    const showRecordingChoices=()=>{
      const level=Number(input(card,"recordingLevel"));
      for(const option of choices.children)option.hidden=level===0 || (level===1 && option.dataset.parameter!=="note");
      purpose.hidden=level===0;
    };
    card.querySelector('[name="recordingLevel"]').addEventListener("change",showRecordingChoices);showRecordingChoices();
    const variants=create("div",{className:"training-variants"});
    for(const [key,label] of [["minimum","Minimalny"],["short","Skrócony"],["substitute","Zastępczy"]]){
      const prior=spec.variants?.[key], node=create("fieldset",{},[create("legend",{text:`Wariant ${label.toLowerCase()} — opcjonalny`}),
        field("Instrukcja",`${key}_instruction`,"textarea",{value:prior?.instruction || "",maxlength:1000}),
        field("Indywidualna wskazówka wariantu (opcjonalna)",`${key}_cue`,"textarea",{value:prior?.clientCue || "",maxlength:1000}),
        field("Granica wariantu",`${key}_stop`,"textarea",{value:prior?.stopCriteria || "",maxlength:1000})]);
      const rows=create("div");for(const row of prior?.plannedSets || [])rows.append(setRow(row,true));
      node.append(rows,button(`Dodaj serię: ${label}`,{onclick:()=>rows.append(setRow({},true))}));
      let replacementId=prior?.exerciseId || null;
      let replacementVideoOk=Boolean(prior?.exerciseSnapshot?.videoReview==="reviewed" && prior?.exerciseSnapshot?.rightsStatus==="confirmed" && prior?.exerciseSnapshot?.approvedVideoUrl);
      const inheritCueField=key==="substitute"?field("Przenieś indywidualną wskazówkę z ćwiczenia bazowego (po sprawdzeniu)",`${key}_inherit_cue`,"checkbox"):null;
      if(inheritCueField){inheritCueField.querySelector("input").checked=prior?.inheritBaseCue===true;node.append(inheritCueField);}
      const varVideoField=field(`Dołącz własny zatwierdzony film wariantu ${label.toLowerCase()}`,`${key}_use_video`,"checkbox");
      const syncVarVideo=()=>{const ok=key==="substitute"?replacementVideoOk:(replacementVideoOk || canUseBaseVideo);const cb=varVideoField.querySelector("input");cb.disabled=!ok;if(!ok)cb.checked=false;varVideoField.hidden=!ok;};
      varVideoField.querySelector("input").checked=Boolean(prior?.useVideo || prior?.videoUrl);
      if(key==="substitute"){
        const search=field("Szukaj ćwiczenia zastępczego","substituteSearch","search"),results=create("div",{className:"training-search-results"}),chosen=create("p",{text:prior?.exerciseSnapshot?.clientName || "Zamiennik nie dziedziczy automatycznie filmu ani wskazówki bazowej."});
        node.append(search,button("Znajdź ćwiczenie zastępcze",{onclick:async()=>{
          try{const response=await api.exercises(input(search,"substituteSearch"));results.replaceChildren();for(const candidate of response.exercises || response || [])results.append(button(candidate.client_name || candidate.name,{onclick:()=>{
            replacementId=candidate.id;
            replacementVideoOk=Boolean(candidate.video_review_status==="reviewed" && candidate.rights_status==="confirmed" && candidate.approved_video_url);
            chosen.textContent=`Wybrany zamiennik: ${candidate.client_name || candidate.name}${replacementVideoOk?" (ma zatwierdzone wideo)":" (bez wideo zamiennika)"}`;
            if(!input(node,`${key}_instruction`))node.querySelector(`[name="${key}_instruction"]`).value=candidate.client_instruction || "";
            syncVarVideo();results.replaceChildren();
          }}));}catch{results.replaceChildren(statusBox("Nie udało się odczytać biblioteki zamienników.","error"));}
        }}),chosen,results);
      }
      node.append(varVideoField);syncVarVideo();
      node.read=()=>{
        const instruction=input(node,`${key}_instruction`);if(!instruction)return null;
        const stopCriteria=input(node,`${key}_stop`);if(!stopCriteria)throw Error("Podaj granicę wybranego wariantu.");
        const clientCue=input(node,`${key}_cue`);
        return {label,instruction,...(clientCue?{clientCue}:{}),stopCriteria,plannedSets:[...rows.children].map(row=>row.read()),
          ...(key==="substitute"?{inheritBaseCue:Boolean(inheritCueField?.querySelector("input").checked)}:{}),
          ...(varVideoField.querySelector("input").checked?{useVideo:true}:{}),
          ...(replacementId?{exerciseId:replacementId}:{})};
      };
      node.variantKey=key;variants.append(node);
    }card.append(variants);
    const view={id:itemId,node:card,unitId:unit.id,read:()=>{
      const level=Number(input(card,"recordingLevel")), reason=input(purpose,"recordingPurpose"),requested={};
      const allowed=level===2?Object.keys({...parameterLabels,note:""}):level===1?["note"]:[];
      for(const name of allowed)if(card.querySelector(`[name="collect_${name}"]`).checked){if(!reason)throw Error("Podaj cel zbierania danych.");requested[name]=reason;}
      if(level===1){if(!reason)throw Error("Podaj cel zbierania minimalnej odpowiedzi.");requested.status=reason;}
      if(level===2 && !Object.keys(parameterLabels).some(name=>Object.hasOwn(requested,name)))throw Error("Dziennik serii wymaga co najmniej jednego parametru liczbowego i celu jego zbierania. Dla samej krótkiej odpowiedzi wybierz poziom 1.");
      if(level===2)requested.kind=reason || "Rozróżnienie serii rozgrzewkowych i roboczych";
      const sets=[...planned.children].map(row=>row.read());
      const variantValues=Object.fromEntries([...variants.children].map(node=>[node.variantKey,node.read()]).filter(([,value])=>value));
      const group=input(card,"groupLabel");
      return {id:itemId,unitId:view.unitId,exerciseId:existing?.exercise_id || exercise.id,name:input(card,"name"),
        dosage:sets.length?doseText(sets):existing?.dosage || "Według indywidualnej instrukcji",frequency:input(card,"frequency"),clientCue:input(card,"clientCue"),stopCriteria:input(card,"stopCriteria"),
        useVideo:Boolean(useVideoField?.querySelector("input").checked),sortOrder:0,
        trainingSpec:{unitId:view.unitId,recordingLevel:level,requestedFields:level===0?{}:requested,plannedSets:sets,variants:variantValues,...(group?{group:{label:group,order:Number(input(card,"groupOrder") || 0)}}:{})}};
    }};
    view.move=field("Przenieś ćwiczenie do jednostki","moveToUnit","select",{options:[]});
    view.move.addEventListener("focusin",refreshMoves);
    view.move.addEventListener("change",()=>moveItemTo(view,unitRows().find(row=>row.unit.id===valueOf(view.move,"moveToUnit"))));
    card.append(create("div",{className:"form-actions"},[
      button("Przesuń ćwiczenie wcześniej",{onclick:()=>{const prior=card.previousElementSibling;if(prior){card.parentElement.insertBefore(card,prior);guard?.dirty();}}}),
      button("Przesuń ćwiczenie później",{onclick:()=>{const next=card.nextElementSibling;if(next){card.parentElement.insertBefore(next,card);guard?.dirty();}}}),
      button("Do poprzedniej jednostki",{onclick:()=>{const idx=unitRows().findIndex(r=>r.unit.id===view.unitId);if(idx>0)moveItemTo(view,unitRows()[idx-1]);}}),
      button("Do następnej jednostki",{onclick:()=>{const idx=unitRows().findIndex(r=>r.unit.id===view.unitId);if(idx>=0 && idx<unitRows().length-1)moveItemTo(view,unitRows()[idx+1]);}}),
      button("Usuń pozycję ze szkicu",{onclick:()=>{if(items.some(item=>item.id===view.id))removedIds.add(view.id);card.remove();guard?.dirty();refreshMoves();}})]),view.move);
    itemViews.push(view);unit.itemHost.append(card);guard?.dirty();refreshMoves();
  };
  const addUnit=initial=>{
    const unit={...initial,id:initial.id || id()};
    const node=create("fieldset",{className:"training-unit-editor"},[create("legend",{text:"Jednostka programu"}),field("Nazwa jednostki","unitLabel","text",{value:unit.label || "",required:true}),
      field("Forma działania","unitForm","select",{value:unit.form || "practice",options:[{value:"practice",label:"Praktyka"},{value:"micro",label:"Mikrotrening"},{value:"full",label:"Pełna jednostka"}]}),
      field("Dzień, częstotliwość lub naturalna kotwica","unitWhen","text",{value:unit.when || "",required:true}),
      field("Miejsce","unitSetting","select",{value:unit.setting || "home",options:[{value:"home",label:"Dom"},{value:"studio",label:"Studio"},{value:"gym",label:"Siłownia"},{value:"outdoors",label:"Na zewnątrz"}]}),
      field("Sposób wykonania","executionContext","select",{value:unit.executionContext || "independent",options:[{value:"independent",label:"Samodzielnie"},{value:"coached",label:"Z trenerem"}]})]);
    unit.itemHost=create("div");node.append(unit.itemHost);unit.node=node;
    const search=field("Szukaj ćwiczenia PL lub EN","exerciseSearch","search"),results=create("div",{className:"training-search-results"});
    node.append(search,button("Wyszukaj w bibliotece",{onclick:async()=>{
      try{const response=await api.exercises(input(search,"exerciseSearch"));clearResults();for(const exercise of response.exercises || response || [])results.append(button(exercise.client_name || exercise.name,{onclick:()=>addItem(unit,exercise)}));if(!results.children.length)results.append(create("p",{text:"Brak przejrzanych ćwiczeń pasujących do wyszukiwania."}));}
      catch{clearResults();results.append(statusBox("Nie udało się odczytać biblioteki. Sprawdź dostęp.","error"));}
    }}),results);
    function clearResults(){results.replaceChildren();}
    node.append(button("Przesuń jednostkę wcześniej",{onclick:()=>{const previous=node.previousElementSibling;if(previous){units.insertBefore(node,previous);guard?.dirty();}}}),
      button("Przesuń jednostkę później",{onclick:()=>{const next=node.nextElementSibling;if(next){units.insertBefore(next,node);guard?.dirty();}}}),
      button("Usuń pustą jednostkę",{onclick:()=>{if(unit.itemHost.children.length){feedback.textContent="Najpierw przenieś lub usuń ćwiczenia tej jednostki.";return;}node.remove();guard?.dirty();refreshMoves();}}));
    node.querySelector('[name="unitLabel"]').addEventListener("change",refreshMoves);
    node.read=()=>({id:unit.id,label:input(node,"unitLabel"),form:input(node,"unitForm"),when:input(node,"unitWhen"),setting:input(node,"unitSetting"),executionContext:input(node,"executionContext")});
    node.unit=unit;
    units.append(node);
    for(const item of items.filter(item=>(item.training_spec?.unitId || item.unit_id)===unit.id))addItem(unit,item,item);
    refreshMoves();
  };
  for(const unit of plan.training_units || [])addUnit(unit);
  form.append(units,button("Dodaj jednostkę",{onclick:()=>addUnit({})}));
  const legacy=items.filter(item=>!item.training_spec?.unitId && !item.unit_id);
  for(const item of legacy)form.append(button(`Przypisz do pierwszej jednostki: ${item.name}`,{onclick:event=>{
    const unit=units.firstElementChild?.unit;if(!unit){feedback.textContent="Najpierw dodaj jednostkę.";return;}
    if(itemViews.some(view=>view.id===item.id))return;addItem(unit,item,item);event.currentTarget.disabled=true;
  }}));
  form.append(button("Zapisz jednostki w szkicu",{type:"submit"}),feedback);
  guard=trackFormEdits(form);
  if(!editable)form.querySelectorAll("input,select,textarea,button").forEach(control=>{control.disabled=true;});
  form.addEventListener("submit",async event=>{
    event.preventDefault();if(!editable || !form.reportValidity())return;
    try{
      const orderedUnits=[...units.children];
      if(!orderedUnits.length || orderedUnits.some(node=>!node.unit.itemHost.children.length))throw Error("Dodaj co najmniej jedną jednostkę i ćwiczenie do każdej jednostki lub usuń puste jednostki.");
      const orderedItems=orderedUnits.flatMap(node=>[...node.unit.itemHost.children].map(card=>itemViews.find(view=>view.node===card)).filter(Boolean));
      const payload={units:orderedUnits.map(node=>node.read()),items:orderedItems.map((view,sortOrder)=>({...view.read(),sortOrder}))};
      if(legacy.some(item=>!removedIds.has(item.id) && !payload.items.some(row=>row.id===item.id)))throw Error("Szkic zawiera wcześniejsze działania bez jednostek. Przypisz je do jednostki lub jawnie usuń pozycję ze szkicu przed zapisem.");
      guard.status("saving");await api.saveDraft(plan.id,plan.content_revision,payload);guard.saved();feedback.textContent="Zapisano szkic. Zatwierdzenie i publikacja pozostają osobnymi decyzjami.";await onSave();
    }catch(error){guard.status(error.writeUncertain?"uncertain":"idle");feedback.textContent=error.message || "Nie udało się zapisać szkicu.";}
  });return form;
}
