import { trainingDateTime } from "./training-format.js";
import { trainerCanReviewClient } from "./trainer-review-access.js";
import { signalInstanceKey, withoutReviewedSignals } from "./decision-support.js";
import { collectWorkspaceSignals } from "./trainer-signals.js";
import { assertTrainerAttentionSnapshot } from "./trainer-attention-snapshot.js";

const DAY_MS = 24 * 60 * 60 * 1000;
const SOURCE_LABELS = Object.freeze({
  session: "Sesja",
  "training-load": "Tolerancja obciążenia",
  "trainer-check": "Sprawdzenie trenera",
  "client-record": "Karta klienta",
  "client-response": "Odpowiedź klienta",
  "training-execution": "Wykonanie treningowe",
  questionnaire: "Ankieta przed PWD",
  process: "Proces"
});

function dateOnly(value) {
  const raw = String(value || "").trim();
  if (!raw) return "";
  const date = new Date(`${raw.slice(0, 10)}T12:00:00Z`);
  return Number.isNaN(date.getTime()) ? "" : date.toISOString().slice(0, 10);
}

function requiredBusinessDate(value) {
  const normalized = dateOnly(value);
  if (!normalized) {
    throw new TypeError("Trainer Attention model: explicit Studio-local today date is required");
  }
  return normalized;
}

function daysFrom(today, value) {
  const start = requiredBusinessDate(today);
  const target = dateOnly(value);
  if (!target) return null;
  return Math.round((new Date(`${target}T12:00:00Z`) - new Date(`${start}T12:00:00Z`)) / DAY_MS);
}

function groupByClient(rows = []) {
  const grouped = new Map();
  for (const row of rows) {
    const clientId = String(row.client_id);
    if (!grouped.has(clientId)) grouped.set(clientId, []);
    grouped.get(clientId).push(row);
  }
  return grouped;
}

function sourceLabel(signal) {
  return SOURCE_LABELS[signal.source] || "Źródło procesu";
}

function stageLabel(client) {
  const explicit = String(client.stage_label || client.stageLabel || "").trim();
  if (explicit) return explicit;
  return client.stage ? `Etap ${client.stage}` : "Proces Studio Las";
}

function nextQuietFact(client) {
  if (client.next_session_date) return `następna sesja ${dateOnly(client.next_session_date)}`;
  if (client.next_review_date) return `Przegląd ${dateOnly(client.next_review_date)}`;
  return "brak otwartego wyjątku";
}

function signalToItem(client, signal) {
  const contactOpen = Boolean(signal.contactReviewId);
  return Object.freeze({
    clientId: client.id,
    client: client.name,
    stage: stageLabel(client),
    kind: contactOpen ? "contact" : signal.level === "urgent-review" ? "urgent" : "signal",
    level: signal.level,
    reason: contactOpen ? "Kontakt nadal wymaga domknięcia" : signal.label,
    context: signal.context || "Zapisany fakt wymaga przeglądu przez trenera.",
    question: contactOpen ? "Co ustalono po kontakcie i czy zmienia to najbliższe prowadzenie?" : signal.trainerQuestion,
    source: `${sourceLabel(signal)} · ${signal.source==="training-execution"?trainingDateTime(signal.sourceDate):signal.sourceDate}`,
    sourceDate: signal.sourceDate,
    signalKey: signal.signalKey,
    signalId: signal.id || null,
    sourceType: signal.source || null,
    sourceId: signal.sourceId || null,
    sourceRevision: signal.sourceRevision || null,
    trainingContext: signal.trainingContext || null,
    contactReviewId: signal.contactReviewId || null,
    sourceChangedSinceContact: false,
    currentSourceRevision: null,
    relatedSignalKeys: Object.freeze([])
  });
}

function reviewDueItem(client, days) {
  const sourceDate = dateOnly(client.next_review_date);
  const overdue = days < 0;
  const identity = {id:"scheduled-review",source:"client-record",sourceDate,sourceId:client.id,sourceRevision:sourceDate};
  return Object.freeze({
    clientId: client.id,
    client: client.name,
    stage: stageLabel(client),
    kind: "review",
    signalKey: signalInstanceKey(identity), signalId: identity.id, sourceType: identity.source, sourceId: client.id, sourceRevision: sourceDate, currentSourceRevision: null, sourceChangedSinceContact: false,
    level: "review",
    reason: overdue ? "Przegląd jest po terminie" : "Przegląd przypada dziś",
    context: overdue
      ? `W karcie klienta zapisano przegląd na ${sourceDate}. System nie ocenia wyniku procesu.`
      : "W karcie klienta zapisano dzisiejszą datę przeglądu. System nie ocenia wyniku procesu.",
    question: "Jaka jest decyzja co dalej na podstawie całego kontekstu?",
    source: `Karta klienta · termin przeglądu · ${sourceDate}`,
    sourceDate
  });
}

function semanticSourceKey(item) {
  if (!item.signalId || !item.sourceType || !item.sourceId) return "";
  return [item.clientId, item.signalId, item.sourceType, item.sourceId].map(String).join("::");
}

function sourceRowKey(item) {
  if (!item.clientId || !item.sourceType || !item.sourceId) return "";
  return [item.clientId, item.sourceType, item.sourceId].map(String).join("::");
}

function buildSourceRevisionIndex(snapshot) {
  const revisions = new Map();
  const remember = (row, sourceType, revisionField) => {
    const revision = row?.[revisionField];
    if (!row?.client_id || !row?.id || !revision) return;
    revisions.set(
      [row.client_id, sourceType, row.id].map(String).join("::"),
      String(revision)
    );
  };

  for (const row of snapshot.clients) remember({...row,client_id:row.id}, "client-record", "next_review_date");
  for (const row of snapshot.sessions) remember(row, "session", "updated_at");
  for (const row of snapshot.trainingLoad) remember(row, "training-load", "updated_at");
  for (const row of snapshot.preSessionChecks) remember(row, "trainer-check", "updated_at");
  for (const row of snapshot.guidanceEvents) remember(row, "client-response", "created_at");
  for (const row of snapshot.questionnaireAssignments) remember(row, "questionnaire", "submitted_at");
  for (const row of snapshot.trainingAttentionSources) remember(row,"training-execution","source_revision");

  return revisions;
}

function collapseOpenContactRevisions(items, generatedSourceItems = [], sourceRevisions = new Map()) {
  const groups = new Map();
  const passthrough = [];
  const generatedBySemanticSource = new Map();

  for (const item of generatedSourceItems) {
    const key = semanticSourceKey(item);
    if (!key) continue;
    if (!generatedBySemanticSource.has(key)) generatedBySemanticSource.set(key, []);
    generatedBySemanticSource.get(key).push(item);
  }

  for (const item of items) {
    const key = semanticSourceKey(item);
    if (!key) {
      passthrough.push(item);
      continue;
    }
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(item);
  }

  const collapsed = [...passthrough];
  for (const [key, group] of groups.entries()) {
    const contacts = group.filter(item => item.kind === "contact");
    if (!contacts.length) {
      collapsed.push(...group);
      continue;
    }

    const contact = [...contacts].sort((left, right) =>
      String(right.sourceRevision || "").localeCompare(String(left.sourceRevision || ""))
    )[0];

    // Compare the unresolved contact with all currently generated source revisions,
    // before review filtering. A current revision may already be reviewed and thus
    // absent from the open list, but the trainer still needs to know that the
    // underlying source changed after the unresolved contact was recorded.
    const relatedByKey = new Map();
    for (const candidate of [...group, ...(generatedBySemanticSource.get(key) || [])]) {
      if (!candidate.signalKey || candidate.signalKey === contact.signalKey) continue;
      relatedByKey.set(candidate.signalKey, candidate);
    }
    const related = [...relatedByKey.values()];

    // Signal generation alone is not enough to prove revision parity: a newer
    // source row can legitimately stop emitting the original signal. Track the
    // loaded source row revision independently so that an unresolved contact still
    // exposes drift even after the trigger clears.
    const currentSourceRevision = sourceRevisions.get(sourceRowKey(contact)) || "";
    const rowRevisionChanged = Boolean(
      currentSourceRevision
      && String(currentSourceRevision) !== String(contact.sourceRevision || "")
    );
    const sourceChangedSinceContact = rowRevisionChanged || related.length > 0;

    collapsed.push(Object.freeze({
      ...contact,
      context: sourceChangedSinceContact
        ? `${contact.context} Zapis zmienił się od otwarcia kontaktu. Sprawdź aktualny kontekst.`
        : contact.context,
      sourceChangedSinceContact,
      currentSourceRevision: currentSourceRevision || contact.sourceRevision || null,
      relatedSignalKeys: Object.freeze(related.map(item => item.signalKey))
    }));
  }

  return collapsed;
}

function attentionRank(item) {
  if (item.level === "urgent-review") return 0;
  if (item.kind === "contact") return 1;
  if (item.kind === "signal") return 2;
  if (item.kind === "review") return 3;
  return 4;
}

export function buildTrainerAttentionModel(snapshot, {
  today,
  trainerProfile,
  reviewSoonDays = 7
} = {}) {
  assertTrainerAttentionSnapshot(snapshot);
  const businessToday = requiredBusinessDate(today);
  if (typeof trainerProfile?.id !== "string" || !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(trainerProfile.id) || trainerProfile.role !== "trainer") throw new Error("Trainer Attention requires the current trainer profile.");

  const questionnaireAssignments = groupByClient(snapshot.questionnaireAssignments);
  // No age cutoff or automatic acknowledgement, including submitted archived cases.
  const clients = snapshot.clients.filter(client => client.status !== "archived" || questionnaireAssignments.has(String(client.id)));
  const sessions = groupByClient(snapshot.sessions);
  const trainingLoad = groupByClient(snapshot.trainingLoad);
  const preSessionChecks = groupByClient(snapshot.preSessionChecks);
  const guidanceEvents = groupByClient(snapshot.guidanceEvents);
  const signalReviews = groupByClient(snapshot.signalReviews);
  const trainingAttentionSources = groupByClient(snapshot.trainingAttentionSources);
  const sourceRevisions = buildSourceRevisionIndex(snapshot);
  const rawAttention = [];
  const generatedSourceItems = [];
  const reviewSoon = [];

  for (const client of clients) {
    const clientId = String(client.id);
    const reviews = signalReviews.get(clientId) || [];
    const archived = client.status === "archived";
    const canReview = trainerCanReviewClient(client, trainerProfile);
    const workspace = {
      questionnaireAssignments: canReview ? questionnaireAssignments.get(clientId) || [] : [],
      sessions: archived ? [] : sessions.get(clientId) || [],
      trainingLoad: archived ? [] : trainingLoad.get(clientId) || [],
      preSessionChecks: archived ? [] : preSessionChecks.get(clientId) || [],
      guidanceEvents: archived ? [] : guidanceEvents.get(clientId) || [],
      trainingAttentionSources: archived ? [] : trainingAttentionSources.get(clientId) || [],
      signalReviews: reviews.filter(review => (!archived || review.signal_key.startsWith("questionnaire-submitted::")) && (canReview || !review.signal_key.startsWith("questionnaire-submitted::")))
    };

    // Generate a review-free view solely to preserve source-revision facts for
    // unresolved contacts. It does not create attention items by itself.
    const sourceGenerated = collectWorkspaceSignals({ ...workspace, signalReviews: [] });
    for (const signal of sourceGenerated.signals) {
      generatedSourceItems.push(signalToItem(client, signal));
    }

    const generated = collectWorkspaceSignals(workspace);
    const open = withoutReviewedSignals(generated, reviews);
    for (const signal of open.signals) {
      if (signal.level === "information" && !signal.contactReviewId) continue;
      rawAttention.push(signalToItem(client, signal));
    }

    const reviewDistance = archived ? null : daysFrom(businessToday, client.next_review_date);
    if (reviewDistance !== null && reviewDistance <= 0) {
      const due = reviewDueItem(client, reviewDistance);
      generatedSourceItems.push(due);
      const reviewed = reviews.some(review => review.signal_key === due.signalKey);
      if (!reviewed) rawAttention.push(due);
    } else if (reviewDistance !== null && reviewDistance <= reviewSoonDays) {
      reviewSoon.push(Object.freeze({
        clientId: client.id,
        client: client.name,
        stage: stageLabel(client),
        date: dateOnly(client.next_review_date),
        days: reviewDistance
      }));
    }
  }

  const clientsById = new Map(clients.map(client => [String(client.id), client]));
  const attention = collapseOpenContactRevisions(rawAttention, generatedSourceItems, sourceRevisions)
    .map(item => Object.freeze({...item, canReview: trainerCanReviewClient(clientsById.get(String(item.clientId)), trainerProfile)}));
  attention.sort((left, right) =>
    attentionRank(left) - attentionRank(right)
      || String(right.sourceDate || "").localeCompare(String(left.sourceDate || ""))
      || String(left.client).localeCompare(String(right.client), "pl")
  );

  const attentionClients = new Set(attention.map(item => String(item.clientId)));
  const upcomingReviewClients = new Set(reviewSoon.map(item => String(item.clientId)));
  const quiet = clients
    .filter(client => client.status !== "archived" && !attentionClients.has(String(client.id)) && !upcomingReviewClients.has(String(client.id)))
    .map(client => Object.freeze({
      clientId: client.id,
      client: client.name,
      stage: stageLabel(client),
      meta: nextQuietFact(client)
    }));

  const counts = Object.freeze({
    situations: attention.length,
    clients: attentionClients.size,
    contacts: attention.filter(item => item.kind === "contact").length,
    signals: attention.filter(item => item.kind === "signal" || item.kind === "urgent").length,
    reviews: attention.filter(item => item.kind === "review").length
  });

  return Object.freeze({
    today: businessToday,
    attention: Object.freeze(attention),
    reviewSoon: Object.freeze(reviewSoon),
    quiet: Object.freeze(quiet),
    counts,
    disclaimer: "To są fakty do przeglądu przez trenera, nie diagnoza ani automatyczna decyzja o zmianie planu."
  });
}
