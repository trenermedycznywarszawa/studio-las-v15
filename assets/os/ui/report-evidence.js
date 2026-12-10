import { REPORT_QUESTIONS, EVIDENCE_LABELS, reportCandidates, reportInput } from "../report-evidence.js";
import { button, checkbox, create, detailsForm, field, formatDate, statusBox, submitForm } from "./common.js";
export function reviewReportButton(workspace,review) {
 const episode=workspace.guidanceLoop?.episodes?.find(item=>item.id===review.episode_id);
 if(!workspace.client?.id || review.client_id!==workspace.client.id || episode?.client_id!==workspace.client.id)return null;
 return button("Przygotuj raport z Review",{onclick:event=>{
  if(!event.currentTarget.isConnected)return;
  const scope=event.currentTarget.closest(".workspace");
  const composer=[...(scope?.querySelectorAll(".report-composer") || [])].find(node=>node.dataset.clientId===workspace.client.id);
  const target=composer || scope?.querySelector("#trainer-reports");if(!target)return;
  if(composer)composer.dispatchEvent(new CustomEvent("report-review-context",{detail:{clientId:workspace.client.id,reviewId:review.id}}));
  for(let node=target;node;node=node.parentElement)if(node.tagName==="DETAILS")node.open=true;
  const focus=target.querySelector(":scope > summary") || target;focus.tabIndex=-1;
  focus.focus({preventScroll:true});focus.scrollIntoView({block:"center"});
 }});
}
export function manualReportComposer(workspace, onSave) {
 if(workspace.sectionStatus && (workspace.sectionStatus.reports !== "ready" || workspace.sectionStatus.measurements !== "ready")) return statusBox("Źródła raportu są niepełne. Dokończ odczyt raportów i pomiarów przed przygotowaniem szkicu.");
 const candidates=reportCandidates(workspace);
 if(candidates.length<3) return statusBox("Do raportu potrzebne są co najmniej 3 datowane źródła z opisem. Nie twórz zastępczych obserwacji tylko po to, by uzupełnić raport.");
 const composer = detailsForm("Przygotuj raport 12 tygodni",submitForm([
  statusBox("Wybierz 3–7 istotnych źródeł. Napisz własną interpretację, decyzję i materiał dla klienta. Zapis tworzy wyłącznie szkic; zatwierdzenie i publikacja są oddzielne."),
  field("Tytuł raportu","title","text",{required:true,maxlength:240}),
  create("fieldset",{className:"report-evidence-picker"},[
   create("legend",{text:"Datowane źródła — wybierz 3–7"}),
   ...candidates.map((item,index)=>create("div",{className:"record","data-source-table":item.table,"data-source-id":item.id,"data-source-index":index},[
    checkbox(`${formatDate(item.date)} · ${item.label} · ${item.excerpt.slice(0,180)}`,`evidence_${index}`),
    create("p",{className:"muted",text:item.immutable ? `Niezmienny zapis: rewizja ${item.revision} · ${new Date(item.recorded_at).toLocaleString("pl-PL")}` : `Wersja zapisu: ${new Date(item.updated_at).toLocaleString("pl-PL")}`}),
    detailsForm("Szczegóły techniczne źródła",create("p",{text:`Źródło: ${item.table}/${item.id}`})),
    create("details",{},[create("summary",{text:"Pełny opis źródła"}),create("p",{className:"preserve-lines",text:item.excerpt})])
   ]))
  ]),
  ...Object.entries(REPORT_QUESTIONS).map(([key,label])=>field(label,key,"textarea",{required:true,maxlength:12000})),
  field("Materiał dla klienta — dokładnie ten tekst będzie widoczny po publikacji","client_material","textarea",{required:true,rows:10,maxlength:12000})
 ],"Zapisz szkic raportu",values=>onSave(reportInput(values,candidates))));
 composer.classList.add("report-composer");
 composer.dataset.clientId=workspace.client.id;
 const context=statusBox("");context.classList.add("report-review-context");context.hidden=true;
 composer.querySelector("form").prepend(context);
 composer.addEventListener("report-review-context",event=>{
  if(!composer.isConnected || event.detail?.clientId!==workspace.client.id)return;
  const review=workspace.guidanceLoop?.reviews?.find(item=>item.id===event.detail.reviewId && item.client_id===workspace.client.id);
  const episode=workspace.guidanceLoop?.episodes?.find(item=>item.id===review?.episode_id && item.client_id===workspace.client.id);
  if(!review || !episode)return;
  const from=episode.started_on,to=review.reviewed_on;
  context.hidden=false;
  context.textContent=`Kontekst: ${workspace.client.name || workspace.client.id} · Review ${review.anchor_week} · ${formatDate(from)} – ${formatDate(to)}. To punkt odniesienia, nie nowe źródło dowodowe. Sprawdź aktualne zapisy i świadomie wybierz dowody; istniejący szkic i zaznaczenia pozostają.`;
  const title=composer.querySelector('[name="title"]');
  if(!title.value)title.value=`Raport 12 tygodni — ${workspace.client.name || workspace.client.id} — Review ${review.anchor_week} (${from} – ${to})`.slice(0,240);
  const references=new Set((review.selected_sources || []).map(item=>`${item.table}/${item.id}`));
  const picker=composer.querySelector(".report-evidence-picker");
  const ranked=[...picker.querySelectorAll(":scope > .record")].map(record=>{
   const index=Number(record.dataset.sourceIndex),item=candidates[index],day=String(item.date).slice(0,10);
   const rank=references.has(`${item.table}/${item.id}`)?0:day>=from && day<=to?1:2;
   let note=record.querySelector(".review-source-context");
   if(!note){note=create("p",{className:"muted review-source-context"});record.prepend(note);}
   note.textContent=rank===0?"Źródło wskazane w Review — sprawdź aktualną wersję.":rank===1?"Źródło z ocenianego okresu.":"Kontekst poza ocenianym okresem — dostępny do świadomego wyboru.";
   return {record,index,rank};
  }).sort((a,b)=>a.rank-b.rank || a.index-b.index);
  for(const item of ranked)picker.append(item.record);
 });
 return composer;
}
export function evidenceReportRecord(report, onTransition) {
 const date=value=>value?new Date(value).toLocaleString("pl-PL"):"—";
 return create("article",{className:"record report-record"},[
  create("h3",{text:report.title}),
  create("p",{text:report.status==="published"?"Opublikowany klientowi":report.status==="archived"?"Wycofany z widoku klienta":report.approved_at?"Zatwierdzony — jeszcze nieopublikowany":"Szkic — nieopublikowany"}),
  create("details",{},[create("summary",{text:"Interpretacja, decyzja i zachowane źródła — tylko trener"}),
   ...Object.entries(REPORT_QUESTIONS).map(([key,label])=>create("div",{},[create("h4",{text:label}),create("p",{className:"preserve-lines",text:report.trainer_working_notes?.[key]})])),
   ...(report.evidence_snapshot||[]).map(item=>create("article",{className:"record"},[
    create("strong",{text:`${formatDate(item.date)} · ${EVIDENCE_LABELS[item.table]||item.table}`}),
    create("p",{className:"preserve-lines",text:item.excerpt}),
    create("p",{className:"muted",text:`Zapis źródłowy ${date(item.recorded_at || item.source_updated_at)}${item.revision ? ` · rewizja ${item.revision}` : ""} · zachowano ${date(item.captured_at)}`}),
    detailsForm("Szczegóły techniczne źródła",create("p",{text:`Źródło: ${item.table}/${item.id}`}))
   ]))
  ]),
  create("h4",{text:"Dokładny materiał dla klienta"}),
  create("p",{className:"preserve-lines",text:report.content}),
  report.approved_at?create("p",{className:"muted",text:`Zatwierdzono ${date(report.approved_at)}`}):null,
  report.published_at?create("p",{className:"muted",text:`Opublikowano ${date(report.published_at)}`}):null,
  report.approved_at || report.published_at ? detailsForm("Audyt zatwierdzenia i publikacji",create("div",{},[
   report.approved_at?create("p",{text:`Zatwierdzono ${date(report.approved_at)} · autor ${report.approved_by || "niezapisany"}`}):null,
   report.published_at?create("p",{text:`Opublikowano ${date(report.published_at)} · autor ${report.published_by || "niezapisany"}`}):null
  ])):null,
  report.status==="draft"?button(report.approved_at?"Opublikuj zatwierdzony raport":"Zatwierdź dokładnie ten raport",{onclick:()=>onTransition(report,report.approved_at?"publish":"approve")}):null,
  report.status==="published"?detailsForm("Wycofaj raport z widoku klienta",submitForm([field("Powód wycofania","reason","textarea",{required:true,maxlength:1000})],"Wycofaj raport",values=>onTransition(report,"withdraw",values.reason))):null,
  report.withdrawn_at?create("p",{text:`Wycofano ${date(report.withdrawn_at)} · ${report.withdrawal_reason}`}):null,
  create("p",{className:"muted",text:"Jeśli treść wymaga zmiany, przygotuj nowy szkic. Ten zapis zachowuje wybrane źródła i treść do przeglądu."})
 ]);
}
