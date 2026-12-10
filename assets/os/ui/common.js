import { runtimeEnvironmentLabel } from "../runtime.js";

const formEdits = new WeakMap();
function editSnapshot(form) {
  return JSON.stringify([...form.querySelectorAll("input, select, textarea")].map(control => [
    control.name || control.getAttribute?.("name") || "",
    ["checkbox", "radio"].includes(control.type) ? control.checked : control.value
  ]));
}

export function confirmFormNavigation(scope) {
  const edits = [...scope.querySelectorAll("form")].map(form => ({form, edit:formEdits.get(form)})).filter(item => item.edit);
  if (edits.some(({edit}) => edit.status === "saving")) return false;
  const uncertain = edits.some(({edit}) => edit.status === "uncertain");
  if (!uncertain && edits.every(({form, edit}) => editSnapshot(form) === edit.baseline)) return true;
  return window.confirm(uncertain
    ? "Nie potwierdzono wyniku wysłanego zapisu. Zmiana widoku nie anuluje tej operacji. Lokalna edycja zniknie. Po powrocie sprawdź zapis przed ponowieniem. Opuścić widok?"
    : "Masz niezapisane zmiany. Opuścić widok i odrzucić lokalną edycję?");
}

export function clear(node) {
  while (node.firstChild) node.removeChild(node.firstChild);
}

export function trackFormEdits(form) {
  const edit = {baseline:editSnapshot(form), status:"idle"};
  formEdits.set(form, edit);
  return {
    status: value => { edit.status = value; },
    dirty: () => { edit.baseline = null; },
    saved: () => { edit.baseline = editSnapshot(form); edit.status = "idle"; }
  };
}

export function create(tag, options = {}, children = []) {
  const node = document.createElement(tag);
  Object.entries(options).forEach(([key, value]) => {
    if (key === "className") node.className = value;
    else if (key === "text") node.textContent = value ?? "";
    else if (key.startsWith("on") && typeof value === "function") {
      node.addEventListener(key.slice(2).toLowerCase(), value);
    } else if (value !== undefined && value !== null && value !== false) {
      node.setAttribute(key, value === true ? "" : String(value));
    }
  });

  (Array.isArray(children) ? children : [children])
    .filter(Boolean)
    .forEach(child => node.append(child instanceof Node ? child : document.createTextNode(String(child))));
  return node;
}

let fieldSerial = 0;
export function field(label, name, type = "text", options = {}) {
  const labelId = `field-label-${++fieldSerial}`;
  let input;
  const shared = {
    name,
    "aria-labelledby": labelId,
    required: options.required,
    disabled: options.disabled,
    autocomplete: options.autocomplete
  };

  if (type === "textarea") {
    input = create("textarea", {
      ...shared,
      rows: options.rows || 3,
      placeholder: options.placeholder || "",
      minlength: options.minlength,
      maxlength: options.maxlength
    });
  } else if (type === "select") {
    input = create("select", shared);
    (options.options || []).forEach(option => input.append(create("option", {
      value: option.value,
      text: option.label,
      disabled: option.disabled,
      selected: option.selected
    })));
  } else {
    input = create("input", {
      ...shared,
      type,
      min: options.min,
      max: options.max,
      step: options.step,
      minlength: options.minlength,
      maxlength: options.maxlength,
      placeholder: options.placeholder || ""
    });
  }

  if (options.value !== undefined && options.value !== null) input.value = options.value;
  return create("label", { className: "field" }, [create("span", { id: labelId, text: label }), input]);
}

export function checkbox(label, name, checked = false, options = {}) {
  const input = create("input", {
    type: "checkbox",
    name,
    disabled: options.disabled,
    required: options.required
  });
  input.checked = checked;
  return create("label", { className: "check-field" }, [input, create("span", { text: label })]);
}

export function formValues(form) {
  const result = Object.fromEntries(new FormData(form).entries());
  form.querySelectorAll('input[type="checkbox"][name]').forEach(input => {
    result[input.name] = input.checked;
  });
  return result;
}

export function button(label, options = {}) {
  return create("button", {
    className: options.className || "button",
    type: options.type || "button",
    text: label,
    onclick: options.onclick ? async event => {
      const target = event.currentTarget;
      try { await options.onclick(event); }
      catch (error) {
        // withWrite keeps rejection semantics for its callers. The DOM boundary
        // owns the last catch, including a failure before withWrite was entered.
        const message = statusBox(error?.displayMessage || "Nie udało się wykonać zapisu. Sprawdź aktualny stan przed ponowieniem.", "error");
        target?.parentElement?.append(message);
      }
    } : undefined,
    disabled: options.disabled
  });
}

export function statusBox(message, kind = "info") {
  return create("div", { className: `status ${kind}`, role: kind === "error" ? "alert" : "status", text: message });
}

export function panel(title, body, note = "") {
  return create("section", { className: "panel" }, [
    create("div", { className: "section-heading" }, [
      create("h2", { text: title }),
      note ? create("p", { text: note }) : null
    ]),
    body
  ]);
}

export function formatDate(value) {
  if (!value) return "—";
  const date = new Date(`${String(value).slice(0, 10)}T12:00:00`);
  return Number.isNaN(date.getTime()) ? String(value) : date.toLocaleDateString("pl-PL");
}

export function recordList(rows, renderRow, emptyText) {
  if (!rows?.length) return create("p", { className: "muted", text: emptyText });
  return create("div", { className: "record-list" }, rows.map(renderRow));
}

export function detailsForm(summary, form) {
  return create("details", { className: "details-card" }, [
    create("summary", { text: summary }),
    form
  ]);
}

export function submitForm(fields, label, onSubmit, className = "form-grid", options = {}) {
  const form = create("form", { className }, [
    ...fields,
    create("div", { className: "form-actions" }, [
      button(label, {
        className: "button primary",
        type: "submit",
        disabled: options.disabled
      })
    ])
  ]);

  if (options.disabledReason) {
    form.prepend(statusBox(options.disabledReason, "error"));
  }

  const edit = {baseline:editSnapshot(form), status:"idle"};
  formEdits.set(form, edit);
  form.addEventListener("submit", async event => {
    event.preventDefault();
    if (!form.reportValidity()) return;

    const submit = form.querySelector('button[type="submit"]');
    submit.disabled = true;
    edit.status = "saving";
    let blocked = false;
    const oldError = form.querySelector(".form-error");
    oldError?.remove();
    try {
      await onSubmit(formValues(form));
      form.reset();
      queueMicrotask(() => { edit.baseline = editSnapshot(form); });
      edit.status = "idle";
    } catch (error) {
      blocked = Boolean(error?.writeConfirmed || error?.writeUncertain);
      edit.status = error?.writeUncertain && !error?.writeConfirmed ? "uncertain" : "idle";
      if (error?.writeConfirmed) {
        form.reset();
        queueMicrotask(() => { edit.baseline = editSnapshot(form); });
      }
      const message = statusBox(error?.displayMessage || "Nie udało się zapisać. Sprawdź pola i komunikat powyżej.", "error");
      message.classList.add("form-error");
      message.tabIndex = -1;
      form.append(message);
      message.focus();
    } finally {
      submit.disabled = blocked || Boolean(options.disabled);
    }
  });
  return form;
}

export function renderFatal(root, message) {
  clear(root);
  root.append(create("main", { className: "center-screen" }, [
    create("section", { className: "fatal-card" }, [
      create("p", { className: "eyebrow", text: "Studio Las" }),
      create("h1", { text: "Nie udało się otworzyć panelu" }),
      create("p", { text: message }),
      create("p", { className: "muted", text: "Dane nie zostały zapisane lokalnie." })
    ])
  ]));
}

export function renderLoading(root, message = "Ładowanie bezpiecznego środowiska…") {
  clear(root);
  root.append(create("main", { className: "center-screen" }, [
    create("div", { className: "loading-card", role: "status", "aria-live": "polite", text: message })
  ]));
}

export function renderLogin(root, { environment, onSubmit, onRecover, message = "" }) {
  clear(root);
  const environmentLabel = runtimeEnvironmentLabel(environment);
  const form = submitForm([
    create("p", { className: "eyebrow", text: `Studio Las · ${environmentLabel}` }),
    create("h1", { text: "Bezpieczne logowanie" }),
    create("p", { className: "muted", text: "Zaloguj się swoim adresem poczty elektronicznej i hasłem." }),
    message ? statusBox(message, "error") : null,
    field("Adres poczty elektronicznej", "email", "email", { required: true, maxlength: 254, autocomplete: "email" }),
    field("Hasło", "password", "password", { required: true, maxlength: 1024, autocomplete: "current-password" })
  ], "Zaloguj", onSubmit, "login-card");

  if (typeof onRecover === "function") {
    form.append(create("div", { className: "form-actions" }, [
      button("Nie pamiętam hasła", { onclick: onRecover })
    ]));
  }

  root.append(create("main", { className: "center-screen" }, [form]));
}
