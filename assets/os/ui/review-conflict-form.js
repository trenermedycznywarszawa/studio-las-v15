import { button, checkbox, create, formatDate, submitForm } from "./common.js";
import { currentLoopEpisode, currentLoopFocus, loopReviewInput } from "../guidance-review-loop.js";
import { reportCandidates } from "../report-evidence.js";

export function reviewConflictForm(workspace, model, fields) {
  let context=workspace, sources=reportCandidates(workspace), request=crypto.randomUUID(), stale=false;
  const originalEpisode=currentLoopEpisode(workspace.guidanceLoop), originalFocus=currentLoopFocus(workspace.guidanceLoop);
  const feedback=create("div", {role:"status"});
  const reload=button("Odczytaj nowe sygnały, zachowując szkic", {onclick:async()=>{
    if (!stale || !model.onReadGuidanceReviewContext) return;
    reload.disabled=true;
    try {
      const fresh=await model.onReadGuidanceReviewContext();
      if (fresh?.client?.id!==workspace.client.id || !fresh.guidanceLoop?.enabled ||
          currentLoopEpisode(fresh.guidanceLoop)?.id!==originalEpisode.id || currentLoopFocus(fresh.guidanceLoop)?.id!==originalFocus.id ||
          fresh.sectionStatus && Object.values(fresh.sectionStatus).some(s=>s!=="ready")) throw Error("Context no longer eligible");
      context=fresh; sources=reportCandidates(fresh);request=crypto.randomUUID();
      const fieldset=form.querySelector("fieldset");
      fieldset.replaceChildren(create("legend",{text:"Aktualne źródła — wybierz ponownie 1–7 do interpretacji"}),
        ...sources.map((s,i)=>checkbox(`${formatDate(s.date)} · ${s.label} · ${s.excerpt.slice(0,180)}`,`source_${i}`)));
      feedback.replaceChildren(create("p",{text:"Odczytano aktualny kontekst. Szkic pozostał. Przejrzyj nowe sygnały, wybierz źródła i świadomie ponów zapis."}),
        checkbox("Przejrzałem aktualne sygnały i ponawiam tę decyzję", "review_context_confirmed"));
      stale=false;
    } catch {
      feedback.textContent="Nie potwierdzono aktualnego kontekstu lub zmienił się epizod/Focus. Szkic zachowany; zapis zablokowany. Sprawdź dostęp i kontekst przed ponowieniem.";
    } finally { reload.disabled=false; }
  }});
  reload.hidden=true;
  const form=submitForm([...fields,feedback,reload],"Zapisz Review",async values=>{
    if (stale || !reload.hidden && values.review_context_confirmed!==true) {
      const error=Error("Review requires deliberate reconciliation");
      error.displayMessage="Przed ponowieniem odczytaj aktualny kontekst, przejrzyj sygnały i potwierdź decyzję. Szkic został zachowany.";
      throw error;
    }
    try {
      return await model.onRecordGuidanceReview(loopReviewInput(values,sources,currentLoopEpisode(context.guidanceLoop),currentLoopFocus(context.guidanceLoop),request,context.guidanceLoop.contextSha256));
    } catch(error) {
      const code=error?.payload?.code || error?.details?.code || error?.cause?.payload?.code || error?.cause?.code || error?.code;
      if (!error?.writeConfirmed && !error?.writeUncertain && (code==="40001" || Number(error?.status)===409)) {
        stale=true; reload.hidden=false;
        error.displayMessage="Pojawiły się nowe sygnały lub zmienił się kontekst Review. Nie zapisano decyzji. Szkic zachowany. Odczytaj kontekst i świadomie ponów zapis.";
      }
      throw error;
    }
  });
  return form;
}
