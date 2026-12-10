import { button, checkbox, create, field, formatDate, panel, statusBox } from "./common.js";

const LABELS={
 safety_current:"Czy obecne objawy lub niedawne zdarzenia zdrowotne wymagają omówienia przed wysiłkiem?",
 safety_restrictions:"Czy masz obecne ograniczenia lub zalecenia dotyczące wysiłku, które trener powinien omówić?",
 functional_goal:"Co chcesz łatwiej robić w codziennym życiu?",
 life_context:"Co w Twoim dniu pomaga lub utrudnia ten cel? Możesz wpisać: nie wiem albo wolę omówić.",
 safety_details:"Opcjonalnie: tylko szczegół potrzebny do rozmowy o bezpieczeństwie",
 trainer_depth:"Opcjonalnie: preferencje, wcześniejsze próby lub pytanie do trenera"
};
const OPTIONS=[{value:"",label:"Wybierz odpowiedź"},{value:"none",label:"Nie zgłaszam"},
 {value:"needs_discussion",label:"Tak, chcę to omówić"},{value:"unknown",label:"Nie wiem"},
 {value:"declined",label:"Wolę omówić bez wpisywania szczegółów"}];
const names={...LABELS,adultConfirmed:"Potwierdzenie ukończenia 18 lat",emergencyContactEnabled:"Opcjonalny kontakt alarmowy",
 "emergencyContact.name":"Imię kontaktu alarmowego","emergencyContact.phone":"Telefon kontaktu alarmowego"};
const views=new WeakMap();
const text=(node,value)=>{if(node.textContent!==value)node.textContent=value;};
function build(q){
 const view={model:q,fields:new Map(),focusSeen:0};
 const wrap=create("div",{className:"questionnaire-workspace"});
 const pane=panel("Ankieta przed PWD — kandydat 3.4",wrap);
 pane.classList.add("pwd-v34");pane.dataset.pwd34Root="";pane.dataset.assignmentId=q.assignment?.id||"";pane.renderKey=q.renderKey;
 view.pane=pane;
 wrap.append(statusBox("Wersja robocza do lokalnych testów syntetycznych. Nie jest dopuszczona do danych rzeczywistych.","info"));
 view.loading=statusBox("Wczytywanie ankiety…","info");view.loading.setAttribute("aria-live","polite");wrap.append(view.loading);
 view.privacy=create("section",{"aria-label":"Informacja przed zapisem"});
 view.noticeText=create("p");view.noticeVersion=create("p",{className:"muted"});
 view.noticeButton=button("Zapoznałem się z roboczą informacją",{onclick:()=>view.model.onNoticeRead()});
 view.noticeSeen=statusBox("Potwierdzono zapoznanie się z informacją. Samo potwierdzenie nie udziela zgody.","info");
 view.privacy.append(create("h3",{text:"Zanim zapiszesz dane"}),view.noticeText,view.noticeVersion,view.noticeButton,view.noticeSeen);wrap.append(view.privacy);
 view.error=statusBox("","error");wrap.append(view.error);
 view.retry=button("Ponów tę samą operację",{onclick:()=>view.model.onRetry()});wrap.append(view.retry);
 view.conflict=create("div",{},[
  create("p",{text:"Najpierw sprawdź wersję serwera. Lokalny wpis pozostanie zachowany i nie zostanie wysłany automatycznie."}),
  button("Sprawdź wersję serwera — zachowaj lokalny wpis",{onclick:()=>view.model.onReloadFromServer()})]);wrap.append(view.conflict);
 view.review=create("div",{},[
  create("p",{text:"Wczytano aktualną rewizję. Twój lokalny wpis jest zachowany. Sprawdź go przed świadomym ponowieniem."}),
  button("Zapisz mój lokalny szkic do sprawdzonej wersji",{onclick:()=>view.model.onConfirmLocalRevision()}),
  button("Odrzuć lokalną edycję i przyjmij stan serwera",{onclick:()=>view.model.onUseServer()})]);wrap.append(view.review);
 view.summary=create("section",{className:"status error",role:"alert",tabindex:"-1","aria-label":"Pola wymagające poprawy"});
 view.summaryList=create("ul");view.summary.append(create("strong",{text:"Sprawdź wskazane pola:"}),view.summaryList);wrap.append(view.summary);
 view.receipt=statusBox("Potwierdzono wycofanie zgody. Dalszy dostęp i użycie zapisanych informacji są ograniczone; nie wykonano automatycznego usunięcia. Dalsze postępowanie wymaga odrębnego rozstrzygnięcia.","info");
 view.receipt.tabIndex=-1;wrap.append(view.receipt);
 view.consent=checkbox("DRAFT: wyraźnie zezwalam na zapis tych syntetycznych odpowiedzi i opcjonalnego profilu jako szkicu. Rozumiem osobny krok przekazania trenerowi.","candidate-consent");
 view.consent.querySelector("input").addEventListener("change",e=>view.model.onConsentChange(e.target.checked));wrap.append(view.consent);
 view.draftNote=create("p",{text:"Szkic odpowiedzi i profilu nie jest dostępny trenerowi. Przekazanie wymaga osobnego, świadomego przycisku. Żadna odpowiedź nie stanowi kwalifikacji ani decyzji trenera."});wrap.append(view.draftNote);
 view.fieldsHost=create("div");wrap.append(view.fieldsHost);
 function add(host,label,name,type="textarea",options={}){
  const node=type==="checkbox"?checkbox(label,name,false):field(label,name,type,{maxlength:2000,...options});
  const control=node.querySelector("input,select,textarea");control.id=`pwd34-${q.assignment?.id||"candidate"}-${name.replace(/\./g,"-")}`;
  const error=create("p",{className:"field-error",id:control.id+"-error"});error.hidden=true;
  control.addEventListener(type==="checkbox"?"change":"input",event=>{
   const value=type==="checkbox"?event.target.checked:event.target.value;
   if(name in LABELS)view.model.onAnswerChange(name,value);else view.model.onProfileChange(name,value);
  });
  host.append(node,error);view.fields.set(name,{control,error});
 }
 const section=(title)=>{const s=create("section",{},[create("h3",{text:title})]);view.fieldsHost.append(s);return s;};
 const safety=section("1. Rdzeń bezpieczeństwa i kwalifikacji");
 add(safety,"Potwierdzam, że mam ukończone 18 lat","adultConfirmed","checkbox");
 for(const name of ["safety_current","safety_restrictions"])add(safety,LABELS[name],name,"select",{options:OPTIONS});
 add(safety,LABELS.safety_details,"safety_details");
 const purpose=section("2. Cel funkcjonalny i kontekst życia");
 for(const name of ["functional_goal","life_context"])add(purpose,LABELS[name],name);
 const depth=section("3. Opcjonalne pogłębienie w rozmowie z trenerem");add(depth,LABELS.trainer_depth,"trainer_depth");
 add(depth,"Chcę opcjonalnie wskazać osobę kontaktową w sytuacji alarmowej","emergencyContactEnabled","checkbox");
 depth.append(create("p",{className:"muted",text:"Nie jest to warunek przekazania ankiety. W realnym użyciu cel i informacja dla tej osoby wymagają odrębnego rozstrzygnięcia. Nie podawaj relacji, adresu ani danych o zdrowiu tej osoby."}));
 view.contact=create("div");depth.append(view.contact);
 add(view.contact,"Imię — opcjonalnie","emergencyContact.name","text",{maxlength:160});
 add(view.contact,"Telefon — opcjonalnie","emergencyContact.phone","tel",{maxlength:160});
 view.saved=statusBox("","info");view.saved.setAttribute("role","status");view.saved.setAttribute("aria-live","polite");wrap.append(view.saved);
 view.submitted=statusBox("Ankieta została świadomie przekazana. Odpowiedzi są zamknięte; trener musi samodzielnie zapisać interpretację i decyzję.","info");wrap.append(view.submitted);
 view.submit=button("Przekaż ankietę i profil trenerowi",{onclick:()=>view.model.onSubmit()});wrap.append(view.submit);
 view.withdraw=button("Wycofaj zgodę i ogranicz dalsze użycie",{onclick:()=>view.model.onConsentChange(false)});wrap.append(view.withdraw);
 view.close=button("Zamknij",{onclick:()=>view.model.close()});wrap.append(view.close);
 return view;
}
function update(view,q){
 view.model=q;const s=q.snapshot||{},withdrawn=Boolean(s.withdrawnAt);
 const privacyReady=Boolean(s.noticeText?.trim()&&s.noticeVersion&&/^[a-f0-9]{64}$/.test(s.noticeSha256||""));
 const loading=q.loading&&!q.snapshot;
 const saving=q.busyAction==="save";
 const editable=privacyReady&&q.consentAccepted&&!q.loading&&!q.submitting&&!q.withdrawIntent&&!withdrawn&&s.status!=="submitted"&&(!q.busy||saving)&&(!q.retryPending||q.pendingAction==="save");
 view.pane.setAttribute("aria-busy",q.loading?"true":"false");
 view.loading.hidden=!loading;view.privacy.hidden=loading||withdrawn;
 text(view.noticeText,privacyReady?s.noticeText:"Brak kompletnej informacji o prywatności — zapis pozostaje zamknięty.");
 text(view.noticeVersion,s.noticeVersion?`Robocza informacja: ${s.noticeVersion}.`:"Wersja informacji nie została potwierdzona.");
 view.noticeButton.hidden=Boolean(s.noticeAcknowledged);view.noticeButton.disabled=!privacyReady||q.busy||q.loading||q.withdrawIntent;
 view.noticeSeen.hidden=!s.noticeAcknowledged;
 view.error.hidden=!q.error||withdrawn;text(view.error,q.error||"");
 view.retry.hidden=!q.retryPending||withdrawn;view.retry.disabled=q.busy;
 view.conflict.hidden=!q.conflict||withdrawn;view.conflict.querySelector("button").disabled=q.busy||q.loading;
 view.review.hidden=!q.reviewRequired||withdrawn;
 view.review.querySelectorAll("button").forEach(b=>{b.disabled=q.busy||q.loading;});
 view.receipt.hidden=!withdrawn;
 view.consent.hidden=loading||q.consentAccepted||withdrawn||!privacyReady;
 view.consent.querySelector("input").disabled=!privacyReady||!s.noticeAcknowledged||q.busy||q.loading||q.withdrawIntent;
 view.draftNote.hidden=loading||withdrawn;
 view.fieldsHost.hidden=loading||withdrawn;
 view.contact.hidden=!q.profileContext?.emergencyContactEnabled;
 const missing=new Set(withdrawn?[]:q.validationMissing||[]),invalid=new Set(withdrawn?[]:q.validationInvalid||[]);
 const issues=[];
 for(const [name,{control,error}]of view.fields){
  const value=name in LABELS?q.answers[name]||"":name.startsWith("emergencyContact.")?q.profileContext?.emergencyContact?.[name.split(".")[1]]||"":q.profileContext?.[name]??false;
  if(control.type==="checkbox"){if(control.checked!==Boolean(value))control.checked=Boolean(value);}
  else if(control.value!==String(value))control.value=String(value);
  control.disabled=!editable;
  const groupBad=name.startsWith("emergencyContact.")&&invalid.has("emergencyContact");
  const bad=missing.has(name)||invalid.has(name)||groupBad;
  const message=missing.has(name)?(name==="adultConfirmed"?"Potwierdź ukończenie 18 lat.":"Uzupełnij to pole; możesz wskazać niewiedzę lub wybrać rozmowę, gdy taka odpowiedź jest dostępna."):
   bad?(name.startsWith("emergencyContact.")?"Sprawdź format kontaktu: tylko imię i telefon, maksymalnie 160 znaków w każdym polu.":"Sprawdź odpowiedź i jej dopuszczalny format lub długość."):"";
  error.hidden=!bad;text(error,message);
  if(bad){control.setAttribute("aria-invalid","true");control.setAttribute("aria-describedby",error.id);issues.push({name,label:names[name],message});}
  else{control.removeAttribute("aria-invalid");control.removeAttribute("aria-describedby");}
 }
 if([...missing,...invalid].some(name=>name.startsWith("__")))issues.push({name:"__payload__",label:"Dane ankiety",message:"Sprawdź format i łączny rozmiar odpowiedzi; skróć zbyt obszerne wpisy."});
 view.summary.hidden=issues.length===0;view.summary.classList.toggle("error",issues.length>0);
 const errorKey=JSON.stringify(issues);
 if(view.errorKey!==errorKey){view.errorKey=errorKey;view.summaryList.replaceChildren(...issues.map(issue=>create("li",{},[
  button(issue.label,{onclick:()=>{const c=view.fields.get(issue.name)?.control||view.summary;c.focus();}}),create("span",{text:" — "+issue.message})])));}
 if(q.validationFocus!==view.focusSeen&&issues.length){
  const request=q.validationFocus;
  queueMicrotask(()=>{
   const target=view.fields.get(issues[0].name)?.control||view.summary;
   if(view.model.validationFocus!==request||view.focusSeen===request||!view.pane.isConnected||view.summary.hidden||target.disabled)return;
   target.focus();if(document.activeElement===target)view.focusSeen=request;
  });
 }
 if(withdrawn&&!view.withdrawnSeen)queueMicrotask(()=>{if(view.receipt.isConnected&&!view.receipt.hidden)view.receipt.focus();});
 view.withdrawnSeen=withdrawn;
 view.saved.hidden=loading||withdrawn||s.status==="submitted"||!q.consentAccepted;
 text(view.saved,q.withdrawIntent?"Oczekiwanie na potwierdzenie wycofania. Nowe zapisy są wstrzymane.":saving?"Zapisywanie szkicu — możesz nadal pisać.":q.retryPending?"Najnowszy lokalny wpis jest zachowany; zapis wymaga potwierdzenia.":q.dirty?"Zmiany zapisują się automatycznie.":"Szkic zapisany.");
 view.submitted.hidden=withdrawn||s.status!=="submitted";
 view.submit.hidden=loading||withdrawn||s.status==="submitted";
 view.submit.disabled=!editable||q.retryPending||q.conflict||q.reviewRequired;
 view.withdraw.hidden=loading||withdrawn||!q.consentAccepted;
 view.withdraw.disabled=q.withdrawIntent||q.loading;
 view.close.disabled=q.busy||q.retryPending||q.conflict||q.reviewRequired||(q.withdrawIntent&&!withdrawn);
}
export function prePwdV34CandidateForm(q){
 const key=q.renderKey||q;let view=views.get(key);
 if(!view){view=build(q);views.set(key,view);}update(view,q);return view.pane;
}
// Caller may mount once and patch without detaching focused input controls.
export function mountPwdV34CandidateForm(host,q){const pane=prePwdV34CandidateForm(q);if(pane.parentElement!==host)host.replaceChildren(pane);return pane;}

export function pwdV34CandidateTrainerBrief(submissions=[]) {
 const latest=[...submissions].filter(item=>item.rendererKey==="pre_pwd_v34_candidate" && item.status==="submitted" && item.submittedAt && item.answers).sort((a,b)=>Date.parse(b.submittedAt)-Date.parse(a.submittedAt))[0];
 if(!latest) return null;
 return panel("Przekazane źródło przed PWD — kandydat 3.4",create("div",{className:"session-brief"},[
  create("p",{text:"To wypowiedzi klienta, nie interpretacja. Brak zgłoszonego objawu nie stanowi potwierdzenia bezpieczeństwa. Odpowiedź nie wiem lub odmowa wymaga rozmowy, a nie automatycznego rozstrzygnięcia."}),
  create("p",{className:"muted",text:`Źródło: wersja ${latest.versionCode} · rewizja ${latest.revision} · przekazano ${formatDate(latest.submittedAt)}`}),
  ...Object.entries(LABELS).filter(([id])=>latest.answers[id]).map(([id,label])=>create("article",{className:"brief-card"},[create("strong",{text:label}),create("p",{text:["safety_current","safety_restrictions"].includes(id) ? OPTIONS.find(option=>option.value===latest.answers[id])?.label || latest.answers[id] : latest.answers[id]})])),
  create("p",{text:latest.profileContext?.adultConfirmed ? "Klient potwierdził ukończenie 18 lat." : "Brak potwierdzenia pełnoletności."}),
  latest.profileContext?.emergencyContactEnabled ? create("p",{text:"Opcjonalny kontakt alarmowy przekazany wraz z ankietą: " + [latest.profileContext.emergencyContact?.name,latest.profileContext.emergencyContact?.phone].filter(Boolean).join(" · ")}) : null,
  create("p",{text:"Interpretacja, dalsze pytania i decyzja należą do trenera. Ta ankieta nie tworzy PWD ani Guidance automatycznie."})
 ]));
}
