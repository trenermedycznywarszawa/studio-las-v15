import { create, field, button } from "./common.js";
import { formatTrainingDose } from "../training-format.js";

export const parameterLabels={repetitions:"Powtórzenia",load:"Obciążenie",durationSeconds:"Czas (s)",distanceM:"Dystans (m)",restSeconds:"Przerwa (s)",rpe:"RPE klienta",rir:"RIR klienta"};
export function valueOf(scope,name) { return scope.querySelector(`[name="${name}"]`)?.value ?? ""; }
export function optionalNumbers(scope,names) {
  const result={};for(const name of names){const value=valueOf(scope,name);if(value!=="")result[name]=Number(value);}return result;
}
export function setRow(initial={}, planned=false, allowed=Object.keys(parameterLabels)) {
  const row=create("fieldset",{className:"training-set"},[create("legend",{text:planned?"Zaplanowana seria":"Wykonana seria"})]);
  row.append(field("Rodzaj serii","kind","select",{value:initial.kind || "",options:[{value:"",label:"Wybierz rodzaj"},{value:"warmup",label:"Rozgrzewkowa"},{value:"working",label:"Robocza"}]}));
  const numeric=planned?["repetitionsMin","repetitionsMax",...allowed.filter(key=>key!=="repetitions")]:allowed;
  const labels={...parameterLabels,repetitionsMin:"Powtórzenia od",repetitionsMax:"Powtórzenia do"};
  for(const name of numeric)row.append(field(labels[name] || name,name,"number",{value:initial[name],min:0,step:["load","rpe"].includes(name)?"any":1}));
  if(numeric.includes("load")){
    row.append(field("Jednostka obciążenia","loadUnit","select",{value:initial.loadUnit || "",options:[{value:"",label:"Nie ustalono"},{value:"kg",label:"kg"},{value:"lb",label:"lb"},{value:"bodyweight",label:"Masa ciała"},{value:"band_label",label:"Opis oporu gumy"}]}),field("Opis oporu gumy","bandLabel","text",{value:initial.bandLabel || "",maxlength:80}));
    const update=()=>{const unit=valueOf(row,"loadUnit");for(const name of ["load","bandLabel"]){const input=row.querySelector(`[name="${name}"]`);input.disabled=name==="bandLabel"?unit!=="band_label":!["kg","lb"].includes(unit);input.closest("label").hidden=input.disabled;}};
    row.querySelector('[name="loadUnit"]').addEventListener("change",update);update();
  }
  if(!planned)row.append(field("Potwierdzam rzeczywiste wartości tej serii","confirmed","checkbox",{value:"yes"}));
  const checkbox=row.querySelector('[name="confirmed"]');if(checkbox)checkbox.checked=initial.confirmed===true;
  row.append(button("Usuń tę serię",{onclick:()=>row.remove()}));
  row.read=()=>{
    const unit=numeric.includes("load")?valueOf(row,"loadUnit"):"",band=unit==="band_label";
    const values=optionalNumbers(row,["kg","lb"].includes(unit)?numeric:numeric.filter(key=>key!=="load"));const kind=valueOf(row,"kind");
    if(!kind)throw Error("Wybierz rodzaj każdej wpisanej serii.");
    if(band){const label=valueOf(row,"bandLabel").trim();if(!label)throw Error("Opisz wybraną gumę i jej opór.");values.loadUnit="band_label";values.bandLabel=label;}
    else if(unit==="bodyweight"){
      values.loadUnit=unit;
      // Preserve an old numeric bodyweight record when editing its source; do
      // not reinterpret the number as kilograms or invent it for new records.
      if(initial.loadUnit==="bodyweight" && typeof initial.load==="number")values.load=initial.load;
    }else if(values.load!==undefined)values.loadUnit=unit;
    if(!planned && !checkbox.checked)throw Error("Potwierdź rzeczywiste wartości wpisanej serii.");
    return {kind,...values,...(planned?{}:{confirmed:true})};
  };return row;
}
export function doseText(sets=[]) {
  return formatTrainingDose(sets);
}

const DEFAULT_VARIANT_LABELS=Object.freeze({
  short:"Wersja skrócona",
  minimum:"Wariant minimalny",
  substitute:"Wariant zastępczy"
});

export function variantLabelOf(key,variant) {
  return variant?.label || DEFAULT_VARIANT_LABELS[key] || "Wariant uzgodniony";
}

function isAuthorizedSnapshot(snapshot) {
  return snapshot?.videoReview==="reviewed" && snapshot?.rightsStatus==="confirmed";
}

export function authorizedVideoUrlOf(item,variant=null,isVariant=false) {
  const spec=item?.training_spec || item?.trainingSpec || {};
  let raw=null;
  if(isVariant){
    if(variant?.useVideo===false)return null;
    if(variant?.videoUrl){
      raw=(!variant.exerciseSnapshot || isAuthorizedSnapshot(variant.exerciseSnapshot))?variant.videoUrl:null;
    }else if(variant?.useVideo===true && isAuthorizedSnapshot(variant.exerciseSnapshot)){
      raw=variant.exerciseSnapshot.approvedVideoUrl || null;
    }
  }else{
    if(item?.useVideo===false)return null;
    const candidate=item?.video_url || item?.videoUrl || (isAuthorizedSnapshot(spec.exerciseSnapshot)?spec.exerciseSnapshot.approvedVideoUrl:null) || null;
    raw=(!spec.exerciseSnapshot || isAuthorizedSnapshot(spec.exerciseSnapshot))?candidate:null;
  }
  if(!raw || typeof raw!=="string")return null;
  try{
    const url=new URL(raw);
    return url.protocol==="https:"?url.href:null;
  }catch{return null;}
}

export function renderAuthorizedVariantContent(target,item,{variantKey="standard",variant=null,group=null}={}) {
  const spec=item?.training_spec || item?.trainingSpec || {};
  const isVariant=variantKey!=="standard";
  const baseCue=item?.client_cue || item?.clientCue || "";
  const cue=isVariant?(variant?.clientCue || (variant?.inheritBaseCue===true?baseCue:"")):baseCue;
  const instruction=isVariant
    ?(variant?.instruction || "Brak instrukcji wariantu. Sprawdź ustalenia z trenerem.")
    :(spec.exerciseSnapshot?.instruction || baseCue || "");
  const sets=isVariant?variant?.plannedSets:spec.plannedSets;
  const boundary=isVariant
    ?(variant?.stopCriteria || "Brak granicy wariantu. Sprawdź ustalenia z trenerem.")
    :(item?.stop_criteria || item?.stopCriteria || "");
  const variantExercise=isVariant?(variant?.exerciseSnapshot?.clientName || variant?.exerciseSnapshot?.name || ""):"";

  if(group?.label)target.append(create("p",{text:`Grupa ${group.label} · kolejność ${group.order ?? ""}`}));
  if(variantExercise && variantExercise!==item?.name){
    target.append(create("p",{text:`Ćwiczenie: ${variantExercise}`}));
  }
  if(instruction)target.append(create("p",{className:"preserve-lines",text:instruction}));
  if(cue && (isVariant || cue!==instruction)){
    target.append(create("p",{className:"preserve-lines",text:`Indywidualna wskazówka: ${cue}`}));
  }
  target.append(
    create("p",{className:"preserve-lines",text:doseText(sets)}),
    create("p",{className:"stop-note preserve-lines",text:`Ustalona granica: ${boundary}`})
  );
  const videoHref=authorizedVideoUrlOf(item,variant,isVariant);
  if(videoHref){
    target.append(create("p",{},[create("a",{href:videoHref,text:"Materiał instruktażowy",target:"_blank",rel:"noopener noreferrer"})]));
  }
}
