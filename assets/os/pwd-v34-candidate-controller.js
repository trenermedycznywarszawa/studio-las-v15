import { validatePwdV34 } from "./questionnaires/pre-pwd-v34-candidate-definition.js";

// Editable local buffer and immutable in-flight command are separate. Receipts
// advance server metadata only; they never replace newer local text/profile.
export class PwdV34CandidateController {
  constructor(api,{onChange=()=>{},onPortalReload=async()=>{},onPortalInvalidated=()=>{}}={}) {
    Object.assign(this,{api,onChange,onPortalReload,onPortalInvalidated}); this.reset();
  }
  reset() {
    this.generation=(this.generation||0)+1; clearTimeout(this.timer);
    this.timer=null; this.pending=null; this.inFlight=null; this.renderKey={};
    this.editVersion=0; this.savedEditVersion=0; this.validateComplete=false;
    this.state={assignment:null,snapshot:null,answers:{},profileContext:{emergencyContactEnabled:false},
      consentAccepted:false,loading:false,busy:false,busyAction:null,error:"",conflict:false,
      reviewRequired:false,withdrawIntent:false,accessUnavailable:false,submitting:false,validationMissing:[],validationInvalid:[],validationFocus:0};
  }
  get model() {
    return {...this.state,candidate:true,renderKey:this.renderKey,retryPending:Boolean(this.pending),
      pendingAction:this.pending?.action,dirty:this.editVersion!==this.savedEditVersion,
      open:a=>this.open(a),close:()=>this.close(),onNoticeRead:()=>this.noticeRead(),
      onConsentChange:v=>this.setConsent(v),onAnswerChange:(k,v)=>this.editAnswer(k,v),
      onProfileChange:(k,v)=>this.editProfile(k,v),onSave:()=>this.save(),onSubmit:()=>this.submit(),
      onRetry:()=>this.retry(),onReloadFromServer:()=>this.reload(),
      onUseServer:()=>this.reload({discardLocal:true}),onConfirmLocalRevision:()=>this.confirmLocalRevision()};
  }
  notify() { this.onChange(this.model); }
  privacyReady() {
    const s=this.state.snapshot;
    return Boolean(s?.noticeText?.trim() && s.noticeVersion && /^[a-f0-9]{64}$/.test(s.noticeSha256||""));
  }
  invalidateSource() {
    this.generation++;clearTimeout(this.timer);this.timer=null;this.pending=null;this.inFlight=null;
    this.state.snapshot=null;this.state.answers={};this.state.profileContext={};this.state.consentAccepted=false;
    this.state.loading=this.state.busy=this.state.submitting=false;this.state.busyAction=null;
    this.state.conflict=this.state.reviewRequired=false;this.state.accessUnavailable=true;
    this.clearValidation();this.state.error="Nie można potwierdzić dostępu do ankiety. Wyloguj się i zaloguj ponownie.";
    this.onPortalInvalidated("access_unavailable");this.notify();
  }
  sourceDenied(e){return [401,403].includes(e?.status??e?.statusCode)||e?.code==="PWD_CONTRACT_CLOSED";}
  async open(assignment) {
    if(this.inFlight||this.pending||this.state.withdrawIntent||this.state.accessUnavailable||this.state.snapshot?.withdrawnAt)return;
    this.reset(); const generation=this.generation;
    this.state.assignment=assignment; this.state.loading=true; this.notify();
    try {const snapshot=await this.api.candidateSnapshot(assignment.id);if(generation===this.generation)this.apply(snapshot);}
    catch(e){if(generation===this.generation){if(this.sourceDenied(e))this.invalidateSource();else this.state.error=e.message||"Nie można otworzyć ankiety.";}}
    finally{if(generation===this.generation){this.state.loading=false;this.notify();}}
  }
  apply(snapshot) {
    if(snapshot?.rendererKey!=="pre_pwd_v34_candidate"||!snapshot.draftEnabled)throw Object.assign(Error("Kandydat ankiety pozostaje zamknięty."),{code:"PWD_CONTRACT_CLOSED"});
    this.state.snapshot=snapshot;this.state.answers=structuredClone(snapshot.answers||{});
    this.state.profileContext={emergencyContactEnabled:false,...structuredClone(snapshot.profileContext||{})};
    this.state.consentAccepted=Boolean(snapshot.healthConsentActive);
    this.editVersion=this.savedEditVersion=0;this.state.conflict=this.state.reviewRequired=false;this.clearValidation();
  }
  editable() {
    const s=this.state;
    return this.privacyReady()&&s.consentAccepted&&!s.loading&&!s.submitting&&!s.withdrawIntent&&
      s.snapshot?.status!=="submitted"&&!s.snapshot?.withdrawnAt&&(!s.busy||s.busyAction==="save")&&(!this.pending||this.pending.action==="save");
  }
  canSave(){return this.privacyReady()&&this.state.consentAccepted&&!this.state.loading&&!this.state.withdrawIntent&&!this.state.snapshot?.withdrawnAt&&this.state.snapshot?.status!=="submitted";}
  clearValidation(){this.validateComplete=false;this.state.validationMissing=[];this.state.validationInvalid=[];}
  updateValidation(complete=this.validateComplete){
    const v=validatePwdV34(this.state.answers,this.state.profileContext,complete);
    this.state.validationMissing=v.missing;this.state.validationInvalid=v.invalid;return v;
  }
  edited(){this.editVersion++;if(!this.pending&&!this.state.conflict)this.state.error="";this.updateValidation();this.schedule();this.notify();}
  editAnswer(id,value){
    if(!this.editable())return;this.state.answers={...this.state.answers,[id]:value};
    if(["safety_current","safety_restrictions"].includes(id)&&value==="")delete this.state.answers[id];
    this.edited();
  }
  editProfile(id,value){
    if(!this.editable())return;const p={...this.state.profileContext};
    if(id.startsWith("emergencyContact."))p.emergencyContact={...(p.emergencyContact||{}),[id.split(".")[1]]:value};else p[id]=value;
    if(!p.emergencyContactEnabled)delete p.emergencyContact;this.state.profileContext=p;this.edited();
  }
  schedule(delay=650){
    clearTimeout(this.timer);this.timer=null;
    if(!this.canSave()||this.pending||this.state.conflict||this.state.reviewRequired||this.state.submitting)return;
    this.timer=setTimeout(()=>{this.timer=null;void this.save({force:false});},delay);
  }
  command(action,payload){
    if(this.inFlight||this.pending||!this.state.snapshot||this.state.snapshot.withdrawnAt)return Promise.resolve(null);
    clearTimeout(this.timer);this.timer=null;
    return this.execute({assignmentId:this.state.assignment.id,action,payload:structuredClone(payload),revision:this.state.snapshot.revision,
      requestId:globalThis.crypto.randomUUID(),editVersion:this.editVersion});
  }
  execute(operation){
    if(this.inFlight)return this.inFlight;
    const generation=this.generation;let saved=false;
    this.state.busy=true;this.state.busyAction=operation.action;this.state.error="";this.notify();
    if(generation!==this.generation)return Promise.resolve(null);
    const work=(async()=>{
      try{
        const result=await this.api.candidateCommand(operation);
        if(generation!==this.generation)return null;this.pending=null;
        if(result?.conflict){this.state.conflict=true;this.state.error="Istnieje nowsza rewizja. Twój lokalny wpis pozostał zachowany; niczego nie nadpisano.";return null;}
        if(result?.validationFailed){
          this.validateComplete=operation.action==="submit";this.state.validationMissing=result.missing||[];
          this.state.validationInvalid=result.invalid||[];this.state.validationFocus++;return null;
        }
        if(operation.action==="withdraw"){
          if(result?.withdrawn!==true)throw Error("Brak potwierdzenia wycofania.");
          clearTimeout(this.timer);this.timer=null;this.pending=null;this.state.consentAccepted=false;this.state.withdrawIntent=true;
          this.state.snapshot={...this.state.snapshot,withdrawnAt:true};this.state.answers={};this.state.profileContext={};
          this.clearValidation();this.state.error="";this.onPortalInvalidated("withdrawal");return result;
        }
        if(!Number.isInteger(result?.revision)||result.revision<this.state.snapshot.revision||(["save","submit"].includes(operation.action)&&result.revision!==operation.revision+1)){
          this.state.conflict=true;this.state.error="Nieaktualne potwierdzenie. Lokalny wpis został zachowany.";return null;
        }
        this.state.snapshot={...this.state.snapshot,revision:result.revision,status:result.status};
        if(operation.action==="notice")this.state.snapshot.noticeAcknowledged=true;
        if(operation.action==="grant")this.state.consentAccepted=true;
        if(operation.action==="save"){this.savedEditVersion=operation.editVersion;saved=true;}
        if(operation.action==="submit"){
          this.state.snapshot.submittedAt=new Date().toISOString();this.clearValidation();
          queueMicrotask(()=>{if(generation===this.generation&&!this.state.withdrawIntent)
            void Promise.resolve().then(()=>this.onPortalReload()).catch(()=>{});});
        }
        return result;
      }catch(e){
        if(generation!==this.generation)return null;
        if(this.sourceDenied(e)){this.invalidateSource();return null;}
        const status=e?.status??e?.statusCode;
        if(!Number.isInteger(status)||status>=500||[408,429].includes(status))this.pending=operation;
        this.state.error=this.pending?"Wynik zapisu nie jest potwierdzony. Ponów tę samą operację. Najnowszy lokalny wpis jest zachowany.":(e.message||"Operacja została odrzucona.");return null;
      }finally{
        if(generation===this.generation){
          this.inFlight=null;this.state.busy=false;this.state.busyAction=null;this.notify();
          if(saved&&this.editVersion>operation.editVersion&&!this.pending&&!this.state.conflict)this.schedule(0);
        }
      }
    })();this.inFlight=work;return work;
  }
  noticePayload(){return{noticeVersion:this.state.snapshot?.noticeVersion,noticeSha256:this.state.snapshot?.noticeSha256};}
  noticeRead(){if(this.privacyReady())return this.command("notice",this.noticePayload());}
  async setConsent(accepted){
    if(accepted){if(!this.privacyReady()||!this.state.snapshot?.noticeAcknowledged||this.state.withdrawIntent)return;return this.command("grant",{...this.noticePayload(),accepted:true});}
    if(!this.state.consentAccepted||this.state.snapshot?.withdrawnAt||this.state.withdrawIntent)return;
    this.state.withdrawIntent=true;this.state.submitting=false;clearTimeout(this.timer);this.timer=null;this.clearValidation();this.notify();
    const generation=this.generation;if(this.inFlight)await this.inFlight;
    if(generation!==this.generation||this.state.snapshot?.withdrawnAt)return;
    this.pending=null;return this.command("withdraw",{});
  }
  async save({force=true}={}){
    if(!this.canSave()||this.pending||this.state.conflict||this.state.reviewRequired)return null;
    if(this.inFlight)return this.inFlight;
    if(!force&&this.editVersion===this.savedEditVersion)return{revision:this.state.snapshot.revision};
    if(!this.updateValidation(false).valid){this.notify();return null;}
    if(this.validateComplete)this.updateValidation(true);
    return this.command("save",{answers:this.state.answers,profileContext:this.state.profileContext});
  }
  async flush(){
    clearTimeout(this.timer);this.timer=null;
    while(this.canSave()&&!this.pending&&!this.state.conflict&&!this.state.reviewRequired){
      if(this.inFlight){await this.inFlight;continue;}
      if(this.editVersion===this.savedEditVersion)return true;
      if(!await this.save({force:false}))return false;
    }return false;
  }
  async submit(){
    if(!this.canSave()||this.pending||this.state.conflict||this.state.reviewRequired||this.state.submitting)return;
    this.validateComplete=true;
    if(!this.updateValidation(true).valid){this.state.validationFocus++;this.notify();return;}
    const generation=this.generation;this.state.submitting=true;this.notify();
    try{if(!await this.flush()||generation!==this.generation||this.state.withdrawIntent)return;await this.command("submit",{confirmTransfer:true});}
    finally{if(generation===this.generation){this.state.submitting=false;this.notify();}}
  }
  retry(){if(this.pending&&!this.inFlight)return this.execute(this.pending);}
  async reload({discardLocal=false}={}){
    if(this.inFlight||this.pending||!this.state.assignment||this.state.withdrawIntent||this.state.accessUnavailable)return;
    const generation=this.generation;const local={answers:this.state.answers,profile:this.state.profileContext,edits:this.editVersion};
    const hadEdits=local.edits!==this.savedEditVersion||this.state.conflict;
    clearTimeout(this.timer);this.timer=null;this.state.loading=true;this.notify();
    try{
      const snapshot=await this.api.candidateSnapshot(this.state.assignment.id);if(generation!==this.generation)return;
      this.apply(snapshot);this.state.error="";
      if(!discardLocal&&hadEdits&&!snapshot.withdrawnAt&&snapshot.status!=="submitted"){
        this.state.answers=local.answers;this.state.profileContext=local.profile;this.editVersion=1;this.savedEditVersion=0;this.state.reviewRequired=true;
      }
    }catch(e){if(generation===this.generation){if(this.sourceDenied(e))this.invalidateSource();else this.state.error=e.message||"Stan serwera niedostępny.";}}
    finally{if(generation===this.generation){this.state.loading=false;this.notify();}}
  }
  confirmLocalRevision(){if(!this.state.reviewRequired||this.state.withdrawIntent)return;this.state.reviewRequired=false;this.notify();return this.save({force:false});}
  async close(){
    if(this.pending||this.state.conflict||this.state.reviewRequired||(this.state.withdrawIntent&&!this.state.snapshot?.withdrawnAt))return;
    if(this.canSave()&&!await this.flush())return;this.reset();this.notify();
  }
}
