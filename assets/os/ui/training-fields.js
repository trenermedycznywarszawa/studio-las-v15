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
