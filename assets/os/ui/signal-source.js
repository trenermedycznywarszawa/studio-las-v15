import {trainingDateTime} from "../training-format.js";
import {formatDate} from "./common.js";

export const SIGNAL_SOURCE_LABELS = Object.freeze({
  session: "Sesja",
  "training-load": "Tolerancja obciążenia",
  "trainer-check": "Sprawdzenie trenera",
  "client-record": "Karta klienta",
  "client-response": "Odpowiedź klienta",
  "training-execution": "Wykonanie treningowe",
  questionnaire: "Ankieta przed PWD",
  process: "Proces"
});

export function signalSourceLine(signal) {
  if(signal.source==="training-execution")return `Wykonanie treningowe · ${trainingDateTime(signal.sourceDate)}`;
  const revision = signal.sourceRevision ? new Date(signal.sourceRevision) : null;
  const time = revision && !Number.isNaN(revision.getTime()) ? ` · zapis ${revision.toLocaleString("pl-PL")}` : "";
  return `${SIGNAL_SOURCE_LABELS[signal.source] || "Źródło procesu"} · ${formatDate(signal.sourceDate)}${time}`;
}
