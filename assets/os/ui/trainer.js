import { trainerAttentionView } from "./trainer-attention.js";
import {
  button,
  clear,
  confirmFormNavigation,
  create,
  detailsForm,
  formatDate,
  panel,
  recordList,
  statusBox
} from "./common.js";
import {
  assessmentForm,
  measurementForm,
  sessionForm,
  trainingLoadForm
} from "./forms.js";
import { runtimeEnvironmentLabel } from "../runtime.js";
import { buildTrainerSessionBrief } from "../session-brief.js";
import { trainerDecisionText } from "../pwd.js";
import { pwdSection } from "./pwd-section.js";
import { plansSection } from "./trainer-guidance.js";
import { trainerQuestionnairePanel } from "./trainer-questionnaire.js";
import { orderTrainerSections } from "./trainer-order.js";
import {
  clientIdentityPanel,
  cycleDecisionSection,
  nowPanel,
  reportsSection,
  signalsSection
} from "./trainer-state.js";

function sourceLine(item) {
  return create("p", {
    className: "brief-source",
    text: `Źródło: ${item.sourceType} · ${formatDate(item.sourceDate)}`
  });
}

function briefFactCard(title, item, emptyText, className = "brief-card") {
  return create("article", { className }, [
    create("h3", { text: title }),
    item
      ? create("div", {}, [create("p", { className: "preserve-lines", text: item.value }), sourceLine(item)])
      : create("p", { className: "muted", text: emptyText })
  ]);
}

function briefListCard(title, items, emptyText, className = "brief-card") {
  const content = items.length
    ? create("div", { className: "brief-list" }, items.map(item => create("div", { className: "brief-list-item" }, [
        create("strong", { text: item.label }),
        create("p", { className: "preserve-lines", text: item.value }),
        sourceLine(item)
      ])))
    : create("p", { className: "muted", text: emptyText });
  return create("article", { className }, [create("h3", { text: title }), content]);
}

function sessionBriefPanel(workspace) {
  const brief = buildTrainerSessionBrief(workspace);
  const title = brief.nextSession
    ? "Przed następną sesją"
    : brief.reviewPoint
      ? "Do kolejnego przeglądu"
      : "Aktualny kontekst";
  const timingCards = [
    brief.nextSession ? briefFactCard("Następna sesja", brief.nextSession, "") : null,
    brief.reviewPoint ? briefFactCard("Punkt przeglądu", brief.reviewPoint, "") : null
  ].filter(Boolean);
  const context = create("div", { className: "brief-grid" }, [
    briefListCard(
      "Bezpieczeństwo i ograniczenia",
      brief.safety,
      "Nie zapisano ograniczeń. To nie jest potwierdzenie ich braku."
    ),
    briefFactCard("Aktualny cel", brief.currentFocus, "Nie zapisano aktualnego celu."),
    briefFactCard("Ostatnia decyzja trenera", brief.lastDecision, "Nie zapisano jeszcze decyzji trenera."),
    briefFactCard("Ostatni sygnał klienta", brief.latestClientSignal, "Klient nie zapisał jeszcze sygnału."),
    briefListCard(
      "Aktualne prowadzenie",
      brief.activeGuidance,
      "Brak aktywnego, opublikowanego prowadzenia.",
      "brief-card wide"
    )
  ]);

  return panel(title, create("div", { className: "session-brief" }, [
    create("p", {
      className: "brief-intro",
      text: "Kontekst z istniejących zapisów. System nie interpretuje go i nie podejmuje decyzji za trenera."
    }),
    timingCards.length ? create("div", { className: "brief-timing" }, timingCards) : null,
    context
  ]), "Tylko odczyt · każdy fakt pokazuje źródło i datę");
}

function sessionRecord(session) {
  return create("article", { className: "record" }, [
    create("strong", { text: formatDate(session.date) }),
    create("p", { className: "preserve-lines", text: session.trainer_observation || "Brak obserwacji" }),
    create("p", { className: "muted preserve-lines", text: trainerDecisionText(session.trainer_decision) || "Brak zapisanej decyzji trenera" })
  ]);
}

function sessionsSection(workspace, model) {
  const sessions = (workspace.sessions || []).filter(session => session.session_type !== "pwd");
  const latest = sessions[0] || null;
  const previousSessions = sessions.slice(1);
  const history = previousSessions.length
    ? create("details", { className: "details-card" }, [
        create("summary", { text: "Pokaż pełną historię sesji" }),
        create("div", { className: "details-content" }, [
          recordList(previousSessions, sessionRecord, "Brak wcześniejszych sesji.")
        ])
      ])
    : null;
  return panel("Sesje", create("div", {}, [
    latest ? sessionRecord(latest) : create("p", { className: "muted", text: "Brak sesji." }),
    history,
    detailsForm("Dodaj sesję", sessionForm(model.onSaveSession))
  ]));
}

function measurementsSection(workspace, model) {
  const measurements = create("div", {}, [
    create("h3", { text: "Pomiary" }),
    recordList(workspace.measurements, item => create("article", { className: "record" }, [
      create("strong", { text: `${formatDate(item.measured_at)} · ${item.source}` }),
      create("p", { text: item.client_summary || item.trainer_interpretation || "Brak podsumowania" })
    ]), "Brak pomiarów."),
    detailsForm("Dodaj pomiar", measurementForm(model.onSaveMeasurement))
  ]);

  const trainingLoad = create("div", {}, [
    create("h3", { text: "Polar / tolerancja obciążenia" }),
    recordList(workspace.trainingLoad, item => create("article", { className: "record" }, [
      create("strong", { text: `${formatDate(item.observed_at)} · ${item.session_type || "Sesja"}` }),
      create("p", { text: `Odczuwany wysiłek: ${item.rpe ?? "—"}, średnie tętno: ${item.hr_avg ?? "—"}` }),
      create("p", { className: "muted", text: item.trainer_note || "Brak notatki" })
    ]), "Brak odczytów."),
    detailsForm("Dodaj odczyt", trainingLoadForm(model.onSaveTrainingLoad))
  ]);

  return panel("Pomiary i tolerancja obciążenia", create("div", { className: "two-column" }, [measurements, trainingLoad]));
}

function assessmentsSection(workspace, model) {
  const ordinaryAssessments = (workspace.assessments || []).filter(item => !item.observation_type);
  return panel("Obserwacje ruchowe", create("div", {}, [
    recordList(ordinaryAssessments, item => create("article", { className: "record" }, [
      create("strong", { text: `${formatDate(item.performed_at)} · ${item.test_name || "Obserwacja"}` }),
      create("p", { text: item.result_text || "Brak opisu" }),
      create("p", { className: "muted", text: item.interpretation || "Bez automatycznej interpretacji" })
    ]), "Brak zapisanych obserwacji."),
    detailsForm("Dodaj obserwację", assessmentForm(model.onSaveAssessment))
  ]));
}

function sectionNavigation(sections) {
  const targets = [
    ["Teraz", sections.now], ["Trening", {id:"trainer-training"}], ["Brief", sections.sessionBrief],
    ["Prowadzenie", sections.guidance], ["Sygnały", sections.signals],
    ["Sesje", sections.sessions], ["PWD", sections.pwd],
    ["Historia", sections.now.querySelector("#trainer-process-history")],
    ["Review i raporty", sections.reports]
  ];
  return create("nav", { className: "trainer-section-nav", "aria-label": "Sekcje karty klienta" }, targets.filter(([, target]) => target).map(([label, reference]) => {
    return create("a", { href: `#${reference.id}`, text: label, onclick: event => {
      if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      const target=document.getElementById(reference.id);
      if(!target)return;
      // Disclose the exact existing target, including any enclosing details.
      for (let node = target; node; node = node.parentElement) {
        if (node.tagName === "DETAILS") node.open = true;
      }
      const focus = target.querySelector(target.tagName === "DETAILS" ? ":scope > summary" : ".section-heading h2") || target;
      if (focus.tagName !== "SUMMARY") focus.tabIndex = -1;
      const header = target.ownerDocument.querySelector(".trainer-topbar");
      const context = target.ownerDocument.querySelector(".active-client-context");
      const offset = Math.max(0, ...[header, context].filter(node => node && getComputedStyle(node).position === "sticky")
        .map(node => node.getBoundingClientRect().height)) + 16;
      focus.style.scrollMarginTop = `${offset}px`;
      focus.focus({ preventScroll: true });
      focus.scrollIntoView({ block: "start" });
    } });
  }));
}

export function renderTrainer(root, model) {
  clear(root);
  const navigate = operation => {
    if (!confirmFormNavigation(root)) return false;
    operation();
    return true;
  };
  const clientSelect = create("select", { className: "client-select", "aria-label": "Wybierz klienta" }, [
    create("option", { value: "", text: "Wybierz klienta" }),
    ...model.clients.map(client => create("option", { value: client.id, text: client.name }))
  ]);
  clientSelect.value = model.activeClientId || "";
  const selectedClient = model.clients.find(client => client.id === model.activeClientId);
  if (selectedClient) {
    clientSelect.title = selectedClient.name;
    clientSelect.setAttribute("aria-describedby", "trainer-selected-client");
  }
  clientSelect.addEventListener("change", () => {
    if (!navigate(() => model.onSelectClient(clientSelect.value))) clientSelect.value = model.activeClientId || "";
  });

  const header = create("header", { className: "topbar trainer-topbar" }, [
    create("div", {}, [
      create("p", { className: "eyebrow", text: `Studio Las · ${runtimeEnvironmentLabel(model.environment)}` }),
      create("h1", { text: "Panel trenera" })
    ]),
    create("div", { className: "top-actions" }, [
      create("span", { className: "role-badge", text: model.profile.display_name || model.profile.email || "Trener" }),
      button("Dostęp klientów", { onclick: () => window.location.assign("./tools/client-access-admin.html") }),
      button("Bezpieczeństwo", { onclick: model.onManageMfa }),
      button("Odśwież", { onclick: () => navigate(model.onReload) }),
      button("Wyloguj", { className: "button danger", onclick: model.onLogout })
    ])
  ]);

  const sidebar = create("aside", { className: "sidebar trainer-sidebar" }, [
    button("Uwaga trenera", {onclick:() => navigate(model.onShowTrainerAttention)}),
    button("Zgłoszenia", {onclick:() => navigate(() => model.onOpenClientContext("inquiries"))}),
    create("h2", { text: "Klienci" }),
    clientSelect,
    selectedClient ? create("p", { id: "trainer-selected-client", className: "selected-client-name", text: `Wybrany klient: ${selectedClient.name}` }) : null
  ]);

  const content = create("main", { className: "workspace" });
  if (model.trainerAttentionView) {
    content.append(model.trainerAttentionLoading ? statusBox("Ładowanie spraw…") : model.trainerAttentionError
      ? create("section", {}, [statusBox("Nie udało się wczytać spraw. Sprawdź dostęp i spróbuj ponownie.", "error"), button("Ponów odczyt", {onclick:model.onRetryTrainerAttention})])
      : trainerAttentionView(model.trainerAttention, {
        ...model, onOpenClientContext: clientId => navigate(() => model.onOpenClientContext(clientId))
      }));
  } else {
  if (model.loading || model.loadError) content.append(statusBox(
    model.loadError || "Ładowanie procesu…", model.loadError ? "error" : "info"));
  if (model.workspace) {
    const workspace = model.workspace;
    if (!model.loading && !model.loadError && workspace.client.id === model.activeClientId) content.append(
      create("p", { className: "active-client-context", text: `Klient: ${workspace.client.name}` })
    );
    const sections = {
      identity: clientIdentityPanel(workspace.client),
      now: nowPanel(workspace, model.attentionSignals, model),
      cycleDecision: Number(workspace.client.stage) === 4 || workspace.cycleDecisions?.length || workspace.guidanceLoop?.reviews?.some(r=>r.anchor_week===12)
        ? cycleDecisionSection(workspace, model)
        : null,
      questionnaireBrief: trainerQuestionnairePanel(workspace, model),
      pwd: pwdSection(workspace, model),
      signals: signalsSection(workspace, model.attentionSignals, model),
      sessionBrief: sessionBriefPanel(workspace),
      sessions: sessionsSection(workspace, model),
      measurements: measurementsSection(workspace, model),
      assessments: assessmentsSection(workspace, model),
      guidance: plansSection(workspace, model),
      reports: reportsSection(workspace, model)
    };
    for (const section of ["measurements", "reports"]) {
      const status = workspace.sectionStatus?.[section];
      if (status && status !== "ready") sections[section] = panel(
        section === "reports" ? "Raporty" : "Pomiary",
        create("div", {}, [
          statusBox(status === "loading" ? "Ładowanie sekcji…" : "Nie udało się wczytać tej sekcji. Pozostały proces jest dostępny.", status === "failed" ? "error" : "info"),
          status === "failed" ? button("Ponów odczyt sekcji", {onclick: () => model.onRetrySection(section)}) : null
        ]));
    }
    for (const [key, section] of Object.entries(sections)) {
      if (section && !section.id) section.id = `trainer-${key === "sessionBrief" ? "brief" : key}`;
    }
    if (!model.loading && !model.loadError && workspace.client.id === model.activeClientId) sidebar.append(sectionNavigation(sections));
    content.append(...orderTrainerSections(workspace.client.stage, sections));
  }

  if (model.loading || model.loadError) {
    for (const scope of [sidebar, content]) scope.querySelectorAll("form input, form select, form textarea, form button, .workspace button").forEach(node => { node.disabled = true; });
    content.querySelectorAll("button").forEach(node => { node.disabled = true; });
  }
  }
  root.append(header, create("div", { className: "app-layout" }, [sidebar, content]));
}
