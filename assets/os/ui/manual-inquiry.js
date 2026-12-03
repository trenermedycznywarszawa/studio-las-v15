import { button, create, field, trackFormEdits } from "./common.js";

const origins = [
  {value: "phone", label: "Telefon"},
  {value: "referral", label: "Polecenie"},
  {value: "in_person", label: "Osobiście"}
];

export function manualInquiryEditor(model, inquiry) {
  const box = create("div");
  const state = model.manual;
  if (!state?.enabled) {
    if (state?.installed) box.append(create("p", {text: "Zapis kontaktu przez trenera czeka na zatwierdzenie zasad prywatności."}));
    return box;
  }
  function open(source) {
    state.draft = {
      key: crypto.randomUUID(), id: source?.id, revision: source?.manual_revision,
      values: {name: source?.submitted_name || "", origin: source?.manual_contact_origin || "",
        phone: source?.submitted_phone || "", email: source?.submitted_email || "",
        reason: source?.broad_goal || "", arrangement: source?.preferred_contact_window || "", correction: ""}
    };
    state.message = "";
    model.redraw();
  }
  if (state.message) box.append(create("p", {role: "status", text: state.message}));
  const draft = state.draft;
  if (!draft) {
    box.append(button("Dodaj pierwszy kontakt", {onclick: () => open(null)}));
    if (inquiry?.source_channel === "trainer_manual" && inquiry.inquiry_status === "open")
      box.append(button("Skoryguj zapis kontaktu", {onclick: () => open(inquiry)}));
    return box;
  }
  const form = create("form", {className: "form-grid"});
  const controls = create("fieldset", {className: "form-grid", disabled: draft.saving || draft.uncertain});
  controls.append(create("legend", {text: draft.id ? "Korekta pierwszego kontaktu" : "Pierwszy kontakt zapisany przez trenera"}));
  function add(label, name, type, options) {
    controls.append(field(label, name, type, {...options, value: draft.values[name]}));
  }
  add("Jak zwracać się do osoby?", "name", "text", {required: true, maxlength: 120});
  add("Skąd zgłoszenie?", "origin", "select", {required: true, options: [{value:"",label:"Wybierz źródło"}, ...origins]});
  controls.append(create("p", {text:"Podaj uzgodniony telefon lub e-mail."}));
  add("Telefon", "phone", "tel", {maxlength: 48});
  add("E-mail", "email", "email", {maxlength: 320});
  add("Powód kontaktu w słowach osoby, zapisany przez trenera", "reason", "textarea", {required:true,maxlength:280});
  add("Ustalenie dotyczące kontaktu (opcjonalnie)", "arrangement", "text", {maxlength:280});
  if (draft.id) add("Powód korekty", "correction", "text", {required:true,maxlength:280});
  form.append(controls, button(draft.uncertain ? "Ponów ten sam zapis" : "Zapisz kontakt", {type:"submit",disabled:draft.saving}));
  if (!draft.saving && !draft.uncertain) form.append(button("Anuluj", {onclick:()=>{state.draft=null;model.redraw();}}));
  const guard = trackFormEdits(form);
  if (draft.saving || draft.uncertain) guard.status(draft.saving ? "saving" : "uncertain");
  else if (draft.edited) guard.dirty();
  form.addEventListener("input", event => {
    draft.values[event.target.name] = event.target.value;
    draft.edited = true;
  });
  form.addEventListener("submit", async event => {
    event.preventDefault();
    if (draft.saving || !form.reportValidity()) return;
    if (!draft.values.phone.trim() && !draft.values.email.trim()) {
      state.message = "Uzupełnij uzgodniony telefon lub e-mail."; model.redraw(); return;
    }
    const {correction, ...payload} = draft.values;
    draft.saving = true;
    model.redraw();
    let result;
    try {
      result = await model.saveManual(draft, payload, correction);
      if (!result?.inquiryId) throw new Error("Missing inquiry receipt");
    } catch (error) {
      draft.saving = false;
      draft.uncertain = !error.status || error.status >= 500 || error.status === 408;
      state.message = draft.uncertain ? "Brak potwierdzenia. Ponów zapis z tymi samymi danymi." : "Odmowa zapisu. Sprawdź dane i aktualną wersję zgłoszenia.";
      model.redraw(); return;
    }
    if (state.draft !== draft) return;
    state.draft = null;
    state.message = result.matchingContact ? "Zapisano. Ten kontakt występuje już w Twoich sprawach." : "Zapisano kontakt.";
    await model.afterManual(result.inquiryId);
  });
  box.append(form);
  return box;
}

export function manualSourceVersions(history) {
  if (!history?.length) return null;
  return create("details", {}, [create("summary", {text:"Historia zapisu trenera"}), ...history.map(v =>
    create("p", {text: [`Wersja ${v.revision}`,new Date(v.recordedAt).toLocaleString("pl-PL"),
      origins.find(o=>o.value===v.payload.origin)?.label, v.payload.name, v.payload.phone, v.payload.email,
      v.payload.reason, v.payload.arrangement, v.reason && `Powód korekty: ${v.reason}`].filter(Boolean).join(" · ")}))]);
}

