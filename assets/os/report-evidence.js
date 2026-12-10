import { formatTrainingCheckpointSummary } from "./training-format.js";

export const REPORT_QUESTIONS = Object.freeze({
 start_goal: "Co było ważne dla tej osoby na początku?",
 start_capability: "Co mogła robić, a co ją ograniczało?",
 change: "Co się zmieniło — w odniesieniu do wybranych źródeł?",
 interpretation: "Interpretacja Damiana — co wynika z tych informacji?",
 decision: "Decyzja Damiana — co z tego wynika dla prowadzenia?",
 current_capability: "Co ta osoba może teraz robić w ważnej dla niej sytuacji?",
 next_step: "Co dalej i kiedy wracamy do oceny?"
});
export const EVIDENCE_LABELS = Object.freeze({sessions:"Sesja / pierwsza wizyta diagnostyczna",assessment_results:"Obserwacja ruchowa",guidance_events:"Odpowiedź / pytanie klienta",home_plans:"Opublikowana wskazówka",body_measurements:"Kontekst pomiaru",training_load_observations:"Kontekst obciążenia",guidance_training_checkpoints:"Przekazany zapis wykonania — dokładna rewizja",guidance_training_decisions:"Interpretacja i decyzja trenera do wykonania"});
export function reportCandidates(workspace) {
 const groups = [
  ["sessions",workspace.sessions,"date",row=>[row.trainer_observation,row.trainer_decision,row.client_summary]],
  ["assessment_results",workspace.assessments,"performed_at",row=>[row.test_name,row.result_text,row.interpretation]],
  ["home_plans",(workspace.homePlans||[]).filter(row=>row.published_at),"published_at",row=>[row.title,row.focus,row.instructions,row.frequency,row.duration]],
  ["guidance_events",workspace.reportGuidanceEvents || workspace.guidanceEvents,"event_date",row=>[row.payload?.note || row.payload?.response]],
  ["body_measurements",workspace.measurements,"measured_at",row=>[row.trainer_interpretation,row.client_summary]],
  ["training_load_observations",workspace.trainingLoad,"observed_at",row=>[row.trainer_note,row.client_summary]]
 ];
 const legacy=groups.flatMap(([table,rows,date,parts])=>(rows||[]).map(row=>({table,id:row.id,updated_at:row.updated_at,date:row[date],recordedAt:row.updated_at || row.created_at,label:table==="sessions" && row.session_type==="pwd" ? "Pierwsza wizyta diagnostyczna" : table==="guidance_events" && row.kind==="client_contact_request" ? "Pytanie klienta" : EVIDENCE_LABELS[table],excerpt:parts(row).filter(Boolean).join("\n")})))
  .filter(item=>item.id && item.date && item.updated_at && item.excerpt.trim());
 const immutable=(workspace.guidanceLoop?.trainingSources||[]).filter(row=>
  ["guidance_training_checkpoints","guidance_training_decisions"].includes(row.table)
  && row.id && Number.isInteger(row.revision) && row.recorded_at && /^[a-f0-9]{64}$/.test(row.source_sha256)
 ).map(row=>({...row,date:row.recorded_at,recordedAt:row.recorded_at,immutable:true,label:EVIDENCE_LABELS[row.table],
  excerpt:row.table==="guidance_training_decisions" ? [row.interpretation,row.decision].filter(Boolean).join("\n")
   : formatTrainingCheckpointSummary(row,workspace)}));
 return [...legacy,...immutable]
  .sort((a,b)=>String(a.date).localeCompare(String(b.date)) || a.id.localeCompare(b.id));
}
export function reportInput(values, candidates) {
 const sources=candidates.filter((_,index)=>values[`evidence_${index}`]===true).map(evidenceReference);
 if(sources.length<3 || sources.length>7) { const error=new Error("Wybierz od 3 do 7 datowanych źródeł."); error.displayMessage=error.message; error.status=400; throw error; }
 return {title:values.title,report:Object.fromEntries([...Object.keys(REPORT_QUESTIONS),"client_material"].map(key=>[key,String(values[key]||"").trim()])),sources};
}
export function evidenceReference(item) {
 return item.immutable ? {table:item.table,id:item.id,revision:item.revision,recorded_at:item.recorded_at,source_sha256:item.source_sha256}
  : {table:item.table,id:item.id,updated_at:item.updated_at};
}
