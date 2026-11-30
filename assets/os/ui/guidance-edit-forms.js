import { field, submitForm } from "./common.js";
import { guidanceChannelLabel } from "../decision-state.js";
export function planEditForm(plan, model) {
  return submitForm([
    field("Tytuł", "title", "text", { value: plan.title, maxlength: 200 }),
    field("Po co", "focus", "textarea", { value: plan.focus, required: true, maxlength: 4000, placeholder: "Cel w języku klienta i krótko: po co ta wskazówka." }),
    field("Ustalenia dla klienta", "instructions", "textarea", { value: plan.instructions, maxlength: 8000, placeholder: "Zapisz wspólne ustalenia i krótkie wyjaśnienie potrzebne klientowi." }),
    field("Kiedy — sytuacja i częstotliwość", "frequency", "text", { value: plan.frequency, placeholder: "Uzgodnione dni i moment dnia lub codzienna sytuacja." }),
    field("Czas", "duration", "text", { value: plan.duration }),
    field("Kanał", "guidance_channel", "select", { value: plan.guidance_channel, required: true,
      options: ["paper", "app", "hybrid"].map(value => ({value, label: guidanceChannelLabel(value)})) })
  ], "Zapisz szkic", values => model.onEditGuidanceDraft(plan.id, values));
}

export function itemEditForm(item, model) {
  return submitForm([
    field("Działanie", "name", "text", { value: item.name, required: true, maxlength: 200 }),
    field("Dawka / sposób wykonania", "dosage", "textarea", { value: item.dosage, required: true, maxlength: 4000 }),
    field("Kiedy — sytuacja i częstotliwość", "frequency", "text", { value: item.frequency, placeholder: "Uzgodnione dni i moment dnia lub codzienna sytuacja." }),
    field("Jak wykonać — wskazówka dla klienta", "client_cue", "textarea", { value: item.client_cue, maxlength: 4000, placeholder: "Opisz sposób wykonania. Jeśli uzgodniliście wariant na trudniejszy dzień, zapisz go tutaj." }),
    field("Granica / kiedy przerwać", "stop_criteria", "textarea", { value: item.stop_criteria, required: true, maxlength: 4000 }),
    field("Link do filmu — opcjonalnie", "video_url", "url", { value: item.video_url }),
    field("Uwzględnij w publikacji", "status", "select", { value: item.status,
      options: [{value: "active", label: "Tak"}, {value: "archived", label: "Nie"}] })
  ], "Zapisz działanie", values => model.onEditGuidanceDraftItem(item.id, values));
}

