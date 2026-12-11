import { button, checkbox, create, detailsForm, field, formatDate, recordList, submitForm } from "./common.js";
import { reportCandidates } from "../report-evidence.js";
import { guidanceLoopHistory } from "./guidance-loop-history.js";
import { reviewConflictForm } from "./review-conflict-form.js";
import { reviewReportButton } from "./report-evidence.js";
import { currentLoopEpisode, currentLoopFocus, effectiveLoopAgreements, latestLoopTwelveWeekReview, loopReviewAnchors, REVIEW_DECISIONS } from "../guidance-review-loop.js";

const text = (label,name,value="",max=4000) => field(label,name,"textarea",{required:true,value,maxlength:max});
const select = (label,name,options) => field(label,name,"select",{required:true,options:[{value:"",label:"Wybierz świadomie"},...options]});
const today = () => new Date().toISOString().slice(0,10);
export function focusBindingForm(plan, workspace, model) {
  const focus = currentLoopFocus(workspace.guidanceLoop);
  if (!workspace.guidanceLoop?.enabled || !focus || plan.status !== "draft" || plan.approved_at) return null;
  return detailsForm("Powiąż dokładną wersję focus i punkt Review",submitForm([
    create("p",{text:`Focus v${focus.version}: ${focus.focus}. Nie zastępuje to treści przeznaczonej dla klienta.`}),
    field("Następny Review (miękki punkt rozmowy)","next_review_on","date",{required:true,min:today(),value:plan.next_review_on || ""})
  ],"Zapisz powiązanie szkicu",values=>model.onBindGuidanceFocus({p_home_plan_id:plan.id,p_focus_version_id:focus.id,p_expected_revision:plan.content_revision,p_next_review_on:values.next_review_on})));
}
export function guidanceReviewLoop(workspace,model) {
  const loop = workspace.guidanceLoop;
  if (!loop?.enabled) return null;
  const episode = currentLoopEpisode(loop), focus = currentLoopFocus(loop), agreements = effectiveLoopAgreements(loop);
  const active = (workspace.homePlans || []).find(plan=>plan.status === "active");
  const previous = [...(loop.episodes || [])].sort((a,b)=>String(b.opened_at).localeCompare(String(a.opened_at)))[0];
  const body = create("section",{className:"review-loop-candidate"},[
    create("h3",{text:"Focus i Review prowadzenia"}),
    guidanceLoopHistory(loop,workspace),
    create("p",{text:"Review to rozmowa i świadoma decyzja. Termin 4., 8. lub 12. tygodnia nie zmienia wskazówki, dostępu ani relacji. Obecność i decyzje ustala się oddzielnie."})
  ]);
  if (!episode) {
    body.append(detailsForm("Rozpocznij jawny epizod prowadzenia",submitForm([
      field("Data początku", "started_on","date",{required:true,max:today(),value:today()}),
      text("Presence — uzgodniona obecność","presence","",1000),text("Decisions — uzgodniony sposób decyzji","decisions","",1000)
    ],"Zapisz początek epizodu",v=>model.onOpenGuidanceLoop({p_client_id:workspace.client.id,p_started_on:v.started_on,p_presence:v.presence,p_decisions:v.decisions,p_previous_decision_id:previous?.closed_by_decision_id || null}),"form-grid",{disabled:Boolean(active),disabledReason:active ? "Najpierw świadomie wycofaj poprzednią wskazówkę." : ""})));
    return body;
  }
  body.append(create("p",{text:`Początek: ${formatDate(episode.started_on)}. Presence: ${agreements.presence}. Decisions: ${agreements.decisions}.`}));
  if (focus) body.append(create("p",{text:`Aktualny focus v${focus.version}: ${focus.focus}`}));
  const focusRequest = crypto.randomUUID();
  body.append(detailsForm(focus ? "Zapisz nową wersję focus" : "Ustal jeden aktualny focus",submitForm([
    text("Focus — jawna decyzja trenera","focus"),text("Prywatne uzasadnienie","rationale")
  ],"Zapisz decyzję o focus",v=>model.onSetGuidanceFocus({p_episode_id:episode.id,p_expected_version:focus?.version || 0,p_focus:v.focus,p_rationale:v.rationale,p_request_id:focusRequest}),"form-grid",{disabled:Boolean(active),disabledReason:active ? "Zmiana focus wymaga uprzedniego, jawnego wycofania aktualnej wskazówki." : ""})));
  body.append(recordList(loopReviewAnchors(loop),a=>create("p",{text:`Tydzień ${a.week}: ${formatDate(a.dueOn)} — ${a.state === "recorded" ? "zapisano Review" : a.state === "due" ? "do rozmowy" : "przed terminem"}.`}),""));
  const published = (workspace.homePlans || []).filter(p=>p.published_at && p.focus_version_id===focus?.id);
  if (focus && published.length) {
    const sources = reportCandidates(workspace);
    body.append(detailsForm("Zapisz świadomy Review",reviewConflictForm(workspace,model,[
      select("Punkt Review","anchor_week",[4,8,12].map(w=>({value:String(w),label:`Tydzień ${w}`}))),
      field("Data rozmowy","reviewed_on","date",{required:true,value:today(),min:episode.started_on,max:today()}),
      select("Dokładna wskazówka","home_plan_id",published.map(p=>({value:p.id,label:`${p.title} · wydanie ${p.release_version}`}))),
      create("fieldset",{},[create("legend",{text:"Wybierz 1–7 źródeł do interpretacji"}),...sources.map((s,i)=>checkbox(`${formatDate(s.date)} · ${s.label} · ${s.excerpt.slice(0,180)}`,`source_${i}`))]),
      text("Interpretacja trenera (prywatna)","interpretation"),select("Decyzja trenera","decision",Object.entries(REVIEW_DECISIONS).map(([value,label])=>({value,label}))),
      text("Uzasadnienie (prywatne)","rationale"),text("Presence — ustalenie po rozmowie","presence",agreements.presence,1000),
      text("Decisions — ustalenie po rozmowie","decisions",agreements.decisions,1000),
      field("Następny Review (opcjonalny)","next_review_on","date",{min:today()}),
      create("p",{text:"Przerwa, skierowanie dalej i zakończenie wymagają uprzedniego jawnego wycofania wskazówki. Sam zapis Review niczego nie publikuje."})
    ])));
  }
  body.append(recordList((loop.reviews || []).filter(r=>r.episode_id===episode.id),r=>create("article",{className:"record"},[
    create("strong",{text:`Review ${r.anchor_week} · ${formatDate(r.reviewed_on)} · ${REVIEW_DECISIONS[r.decision]}`}),
    create("p",{text:r.interpretation}),create("p",{text:r.rationale}),create("p",{text:`Presence: ${r.presence_agreement}. Decisions: ${r.decisions_agreement}.`}),reviewReportButton(workspace,r)
  ]),"Brak Review. System nie tworzy decyzji automatycznie."));
  const review = latestLoopTwelveWeekReview(loop);
  const next = (workspace.cycleDecisions || []).find(d=>d.loop_review_id===review?.id);
  if (next && !active) body.append(button("Zamknij epizod zgodnie z zapisaną decyzją co dalej",{onclick:()=>model.onCloseGuidanceLoop({p_episode_id:episode.id,p_next_decision_id:next.id})}));
  return body;
}
