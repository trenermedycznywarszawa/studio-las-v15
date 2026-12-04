import { validateTrainingPayload } from "./training-domain.js";
// Transient controls only. All acknowledged checkpoints/history live on the server.
export class TrainingExecutionController {
  constructor(api, onChange, makeId = () => crypto.randomUUID(), now = () => new Date().toISOString()) {
    this.api=api; this.onChange=onChange; this.makeId=makeId; this.now=now;
    this.execution=null; this.pending=null; this.startAttempt=null; this.error=""; this.saving=false; this.disposed=false;
  }
  emit() { if (!this.disposed) this.onChange(this); }
  dispose() { this.disposed=true; }
  async start(planId, unitId, sessionId=null) {
    if(this.saving) return;
    this.startAttempt ||= {planId,unitId,sessionId,id:this.makeId()};
    const attempt=this.startAttempt;
    if(attempt.planId!==planId || attempt.unitId!==unitId) throw Error("Najpierw potwierdź poprzednią próbę rozpoczęcia.");
    this.saving=true;this.error="";this.emit();
    try {
      const saved=await this.api.start(attempt.planId,attempt.unitId,attempt.id,attempt.sessionId);
      if(!saved?.id) throw Error("Brak potwierdzenia rozpoczęcia.");
      if(this.disposed)return;
      this.execution=saved;this.startAttempt=null;this.draftPayload=null;this.lastSavedStatus=null;
    } catch(error) { if(!this.disposed){this.accessDenied=[401,403].includes(Number(error.status));this.error=this.accessDenied?"Nie można potwierdzić dostępu.":"Nie potwierdzono rozpoczęcia. Ponów tę samą próbę.";if(Number(error.status)>=400 && Number(error.status)<500 && ![408,429].includes(Number(error.status)))this.startAttempt=null;} }
    finally { this.saving=false;this.emit(); }
  }
  resume(execution) {
    if(this.pending || this.saving)throw Error("Najpierw potwierdź oczekujący zapis.");
    this.execution=structuredClone(execution);this.draftPayload=null;this.error="";this.emit();
  }
  async save(payload, correctionReason=null) {
    if(this.saving)return;
    if(!this.execution)throw Error("Najpierw rozpocznij jednostkę.");
    if(this.pending)throw Error("Ponów tę samą próbę przed zmianą danych.");
    const actual={...payload,occurredAt:payload.occurredAt || this.now()};
    if(this.execution.instruction_snapshot)validateTrainingPayload(this.execution.instruction_snapshot,this.execution.unit_id,actual,this.execution.source_actor_type);
    this.pending={id:this.makeId(),executionId:this.execution.id,
      revision:Number(this.execution.revision || 0),payload:structuredClone(actual),reason:correctionReason};
    this.draftPayload=structuredClone(this.pending.payload);
    return this.retry();
  }
  async retry() {
    if(!this.pending || this.saving)return;
    const attempt=this.pending;this.saving=true;this.error="";this.emit();
    try {
      const receipt=attempt.reason
        ?await this.api.correct(attempt.executionId,attempt.revision,attempt.id,attempt.reason,attempt.payload)
        :await this.api.checkpoint(attempt.executionId,attempt.revision,attempt.id,attempt.payload);
      if(!receipt || !Number.isInteger(Number(receipt.revision)))throw Error("Brak potwierdzenia rewizji.");
      if(this.disposed)return;
      this.execution={...this.execution,revision:Number(receipt.revision),status:attempt.payload.status,
        latest_payload:structuredClone(attempt.payload),latest_checkpoint:receipt};
      this.pending=null;this.draftPayload=null;this.lastSavedStatus=attempt.payload.status;
    } catch(error) {
      if(this.disposed)return;
      const status=Number(error.status || 0);
      if(status>=400 && status<500 && ![408,429].includes(status)) {
        this.pending=null;
        if([401,403].includes(status)){this.accessDenied=true;this.execution=null;this.draftPayload=null;}
        this.error=status===409?"Zapis zmienił się. Wczytaj historię i sprawdź ostatnią rewizję.":"Zapis odrzucony. Sprawdź dostęp, pola i wersję programu.";
      } else this.error="Nie potwierdzono zapisu. Ponów tę samą próbę; identyfikator i treść pozostają zachowane.";
    } finally { this.saving=false;this.emit(); }
  }
}
