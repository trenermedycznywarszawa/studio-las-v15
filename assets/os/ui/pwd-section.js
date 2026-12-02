import { PWD_OBSERVATION_TYPES, trainerDecisionText } from "../pwd.js";
import { guidanceStartState } from "../guidance-start.js";
import { create, detailsForm, formatDate, panel, recordList } from "./common.js";
import { firstGuidanceComposer } from "./first-guidance.js";
import { pwdForm } from "./pwd-form.js";

function renderPwdObservation(observation) {
  return create("article", { className: "record" }, [
    create("strong", { text: observation.test_name || "Obserwacja" }),
    create("p", { className: "muted", text: PWD_OBSERVATION_TYPES[observation.observation_type] || "Typ nieznany" }),
    create("p", { text: observation.result_text || "Brak opisu" }),
    observation.reaction_text
      ? create("p", { className: "muted", text: `Reakcja: ${observation.reaction_text}` })
      : null
  ]);
}

export function pwdSection(workspace, model) {
  const gate = guidanceStartState(workspace);
  const pwdSessions = (workspace.sessions || []).filter(session => session.session_type === "pwd");
  const observations = workspace.assessments || [];
  const renderPwdSession = session => {
    const sessionObservations = observations.filter(item => item.session_id === session.id);
    return create("article", { className: "record" }, [
      create("strong", { text: `Pierwsza wizyta diagnostyczna · ${formatDate(session.date)}` }),
      create("p", { text: session.client_summary || "Cel i znaczenie zapisano w karcie klienta." }),
      create("p", { text: session.trainer_observation || "Brak kontekstu i interpretacji." }),
      create("p", { className: "muted", text: `Decyzja: ${trainerDecisionText(session.trainer_decision) || "brak"}` }),
      create("p", { className: "muted", text: `Kolejny krok: ${session.client_next_step || "brak"}` }),
      create("div", { className: "record-list" }, sessionObservations.length
        ? sessionObservations.map(renderPwdObservation)
        : [create("p", { className: "muted", text: "Brak obserwacji podczas tej pierwszej wizyty diagnostycznej." })])
    ]);
  };
  const latest = pwdSessions[0] || null;
  const previousSessions = pwdSessions.slice(1);
  const history = previousSessions.length
    ? create("details", { className: "details-card" }, [
        create("summary", { text: "Pokaż pełną historię pierwszych wizyt diagnostycznych" }),
        create("div", { className: "details-content" }, [
          recordList(previousSessions, renderPwdSession, "Brak wcześniejszych zapisów pierwszych wizyt diagnostycznych.")
        ])
      ])
    : null;
  const formLabel = latest ? "Dodaj korektę pierwszej wizyty diagnostycznej" : "Zapisz pierwszą wizytę diagnostyczną";
  return panel("Pierwsza wizyta diagnostyczna", create("div", {}, [
    create("p", { className: "muted", text: "Cel klienta → kontekst i granice → maksymalnie 3 adekwatne obserwacje → interpretacja trenera → świadoma decyzja. System nie wybiera obserwacji ani decyzji automatycznie." }),
    latest ? renderPwdSession(latest) : create("p", { className: "muted", text: "Brak zapisanej pierwszej wizyty diagnostycznej." }),
    gate.required && gate.allowed && latest && gate.pwdSessionId === latest.id ? firstGuidanceComposer(latest, model) : null,
    !gate.allowed ? create("p", { className: "status", text: gate.message }) : null,
    history,
    latest
      ? create("p", { className: "muted", text: "Poprzednia pierwsza wizyta diagnostyczna pozostanie w historii." })
      : null,
    detailsForm(formLabel, pwdForm(model.onSavePwd)),
    create("p", { className: "muted", text: "Zapis pierwszej wizyty diagnostycznej nie tworzy ani nie publikuje wskazówki. Przygotowanie i publikacja pierwszej wskazówki pozostają osobnym krokiem w sekcji Prowadzenie klienta." })
  ]));
}
