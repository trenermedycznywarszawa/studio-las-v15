import { button, checkbox, create, field, trackFormEdits } from "./common.js";

const origins = [
  {value: "phone", label: "Telefon"},
  {value: "referral", label: "Polecenie"},
  {value: "in_person", label: "Osobiście"}
];
const reasons = [
  {value:"conversation",label:"Najpierw rozmowa"},
  {value:"everyday_movement",label:"Ruch na co dzień"},
  {value:"return_to_activity",label:"Powrót do aktywności"},
  {value:"strength_after_break",label:"Siła i kondycja po przerwie"},
  {value:"movement_confidence",label:"Większa pewność w ruchu"}
];
const arrangements = [{value:"agree_later",label:"Do uzgodnienia"},
  {value:"phone",label:"Telefon"},{value:"email",label:"E-mail"}];
const corrections = [{value:"contact_correction",label:"Korekta kontaktu"},
  {value:"source_correction",label:"Korekta źródła"},
  {value:"scope_minimization",label:"Ograniczenie zakresu danych"},
  {value:"notice_record_correction",label:"Korekta zapisu przekazania informacji"}];

export function manualInquiryEditor(model, inquiry) {
  const box = create("div");
  const state = model.manual;
  if (!state?.enabled) {
    if (state?.installed) box.append(create("p", {text: "Zapis kontaktu przez trenera czeka na zatwierdzenie zasad prywatności."}));
    if (state?.privacyContract) box.append(create("details", {}, [
      create("summary", {text:"Przygotowany kontrakt — DRAFT, zapis pozostaje zamknięty"}),
      create("p", {text:state.privacyContract.text}),
      create("p", {text:`Wersja: ${state.privacyContract.version}. Projekt wymaga przeglądu i odrębnej decyzji o aktywacji.`})
    ]));
    return box;
  }
  function open(source) {
    state.draft = {
      key: crypto.randomUUID(), id: source?.id, revision: source?.manual_revision,
      values: {name: source?.submitted_name || "", origin: source?.manual_contact_origin || "",
        phone: source?.submitted_phone || "", email: source?.submitted_email || "",
        reason: reasons.some(r=>r.value===source?.broad_goal) ? source.broad_goal : "conversation",
        arrangement: arrangements.some(r=>r.value===source?.preferred_contact_window) ? source.preferred_contact_window : "agree_later",
        correction: "", deliveredVia:"", deliveredAt:"", scopeAcknowledged:false}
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
  const contract = state.privacyContract;
  if (!contract || contract.status !== "APPROVED") {
    box.append(create("p", {text:"Brak zatwierdzonej wersji informacji. Zapis pozostaje zamknięty."}));
    return box;
  }
  controls.append(create("p", {text:contract.text}));
  controls.append(create("p", {text:"Zapisz tylko uzgodniony kontakt i ogólny cel rozmowy. Bez danych zdrowotnych, danych innych osób i swobodnych notatek."}));
  function add(label, name, type, options) {
    controls.append(field(label, name, type, {...options, value: draft.values[name]}));
  }
  add("Jak zwracać się do osoby?", "name", "text", {required: true, maxlength: 120});
  add("Skąd zgłoszenie?", "origin", "select", {required: true, options: [{value:"",label:"Wybierz źródło"}, ...origins]});
  controls.append(create("p", {text:"Podaj uzgodniony telefon lub e-mail."}));
  add("Telefon", "phone", "tel", {maxlength: 48});
  add("E-mail", "email", "email", {maxlength: 320});
  add("Ogólny cel rozmowy", "reason", "select", {options:reasons});
  add("Preferowany sposób kontaktu", "arrangement", "select", {options:arrangements});
  add("Jak przekazano informację przed zapisem?", "deliveredVia", "select", {required:true,options:[
    {value:"",label:"Wybierz"},{value:"read_aloud",label:"Odczytano"},{value:"email_link",label:"Link e-mailem"},
    {value:"paper",label:"Na papierze"},{value:"shown_screen",label:"Pokazano na ekranie"}]});
  add("Kiedy przekazano informację?", "deliveredAt", "datetime-local", {required:true});
  controls.append(checkbox("Potwierdzam ograniczony zakres zapisu; to nie jest zgoda osoby ani podstawa prawna", "scopeAcknowledged", draft.values.scopeAcknowledged, {required:true}));
  if (draft.id) add("Powód korekty", "correction", "select", {required:true,options:[{value:"",label:"Wybierz"},...corrections]});
  form.append(controls, button(draft.uncertain ? "Ponów ten sam zapis" : "Zapisz kontakt", {type:"submit",disabled:draft.saving}));
  if (!draft.saving && !draft.uncertain) form.append(button("Anuluj", {onclick:()=>{state.draft=null;model.redraw();}}));
  const guard = trackFormEdits(form);
  if (draft.saving || draft.uncertain) guard.status(draft.saving ? "saving" : "uncertain");
  else if (draft.edited) guard.dirty();
  form.addEventListener("input", event => {
    draft.values[event.target.name] = event.target.type === "checkbox" ? event.target.checked : event.target.value;
    draft.edited = true;
  });
  form.addEventListener("submit", async event => {
    event.preventDefault();
    if (draft.saving || !form.reportValidity()) return;
    if (!draft.values.phone.trim() && !draft.values.email.trim()) {
      state.message = "Uzupełnij uzgodniony telefon lub e-mail."; model.redraw(); return;
    }
    const {correction, deliveredVia, deliveredAt, scopeAcknowledged, ...contact} = draft.values;
    // Keep the exact payload on uncertain retry, including delivery timestamp.
    const payload = draft.retryPayload || {...contact, privacy:{noticeVersion:contract.version,
      noticeSha256:contract.sha256,deliveredVia,deliveredAt:new Date(deliveredAt).toISOString(),scopeAcknowledged}};
    draft.retryPayload = payload;
    draft.saving = true;
    model.redraw();
    let result;
    try {
      result = await model.saveManual(draft, payload, correction);
      if (!result?.inquiryId) throw new Error("Missing inquiry receipt");
    } catch (error) {
      draft.saving = false;
      draft.uncertain = !error.status || error.status >= 500 || error.status === 408;
      if (!draft.uncertain) draft.retryPayload = null;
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
      reasons.find(r=>r.value===v.payload.reason)?.label || v.payload.reason,
      arrangements.find(r=>r.value===v.payload.arrangement)?.label || v.payload.arrangement,
      v.payload.privacy && `Informacja: ${v.payload.privacy.noticeVersion}, ${v.payload.privacy.deliveredVia}, ${v.payload.privacy.deliveredAt}`,
      v.reason && `Powód korekty: ${corrections.find(r=>r.value===v.reason)?.label || v.reason}`].filter(Boolean).join(" · ")}))]);
}

