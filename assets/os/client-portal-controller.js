import { ClientContactController } from "./client-contact-controller.js";
// Ephemeral UI state only: never persist response text or receipts in browser storage.
export class ClientPortalController {
  constructor(repository, onChange, makeId = () => crypto.randomUUID()) {
    this.repository = repository; this.onChange = onChange; this.makeId = makeId;
    this.contacts = new ClientContactController(this);
    this.snapshot = null; this.responses = {}; this.contacts.reset(); this.error = ""; this.loading = false; this.disposed = false; this.readVersion = 0;
    this.accessEpoch = 0; this.accessClosed = false; this.accessReason = "";
  }
  emit() { if (!this.disposed) this.onChange({snapshot:this.snapshot,responseStates:this.responses,contactStates:this.contacts.states,error:this.error,loading:this.loading,accessClosed:this.accessClosed,accessReason:this.accessReason}); }
  isLive(epoch = this.accessEpoch) { return !this.disposed && !this.accessClosed && epoch === this.accessEpoch; }
  reset() { this.disposed = true; this.accessEpoch++; this.readVersion++; this.snapshot = null; this.responses = {}; this.contacts.reset(); this.loading = false; }
  // UI invalidation follows the already confirmed server contract. It does not
  // log out Auth, change publication or make any new legal/domain decision.
  invalidateAccess(reason = "withdrawal") {
    if (this.disposed) return;
    this.accessEpoch++; this.readVersion++;
    this.accessClosed = true; this.accessReason = reason === "withdrawal" ? "withdrawal" : "access_unavailable";
    this.snapshot = null; this.responses = {}; this.contacts.reset(); this.loading = false; this.error = "";
    this.emit();
  }
  async load(afterSave = null) {
    if (!this.isLive()) return;
    const epoch = this.accessEpoch;
    const version = ++this.readVersion;
    this.loading = true; this.error = ""; this.emit();
    try {
      const snapshot = await this.repository.getClientPortalSnapshot();
      if (!this.isLive(epoch) || version !== this.readVersion) return;
      this.snapshot = snapshot;
      this.contacts.reconcile(snapshot);
      for (const [id, entry] of Object.entries(this.responses)) {
        const saved = snapshot.homePlan?.items?.find(item => item.id === id)?.todayResponse;
        if (saved) { entry.status = "saved"; entry.receipt = saved; continue; }
        if (entry.receipt && entry.receipt.eventDate !== snapshot.serverDate) { delete this.responses[id]; continue; }
        if (!entry.receipt && entry.serverDate && entry.serverDate !== snapshot.serverDate) {
          entry.status = "failed";
          entry.message = "Nie udało się potwierdzić odpowiedzi z poprzedniego dnia. Nie wysyłamy jej jako dzisiejszej. Jeśli chcesz odpowiedzieć dziś, sprawdź treść i zapisz ją ponownie.";
        }
      }
    } catch (error) {
      if (!this.isLive(epoch) || version !== this.readVersion) return;
      if ([401,403].includes(Number(error.status))) {
        this.snapshot = null; this.responses = {}; this.contacts.reset();
        this.error = "Nie można potwierdzić dostępu. Zaloguj się ponownie lub skontaktuj się z Damianem.";
      } else {
        this.error = afterSave ? "Odpowiedź została zapisana. Nie udało się odświeżyć widoku. Nie wysyłaj jej ponownie." : "Nie udało się odświeżyć danych. Możesz spróbować ponownie.";
        if (afterSave && this.responses[afterSave]) this.responses[afterSave].status = "saved_refresh_failed";
      }
    } finally { if (this.isLive(epoch) && version === this.readVersion) { this.loading = false; this.emit(); } }
  }
  async submit(itemId, text, contactRequested = false) {
    if (!this.isLive()) return;
    const epoch = this.accessEpoch;
    const existing = this.responses[itemId];
    if (existing && ["saving","saved","saved_refresh_failed"].includes(existing.status)) return;
    const item = this.snapshot?.homePlan?.items?.find(row => row.id === itemId);
    if (item?.todayResponse) return;
    if (!item && existing?.status !== "uncertain") return;
    const entry = existing?.status === "uncertain" ? existing : {
      homePlanItemId:itemId, homePlanId:this.snapshot.homePlan.id,
      contactRequested:contactRequested === true, response:String(text || "").trim(), submissionId:this.makeId(), serverDate:this.snapshot.serverDate
    };
    entry.status = "saving"; entry.message = ""; this.responses[itemId] = entry; this.emit();
    try {
      const receipt = await this.repository.saveClientCheckin(entry);
      if (!this.isLive(epoch)) return;
      if (!receipt?.id || !receipt?.savedAt) throw new Error("Missing save receipt");
      entry.receipt = receipt; entry.status = "saved"; this.emit();
    } catch (error) {
      if (!this.isLive(epoch)) return;
      const status = Number(error.status || 0);
      if ([401,403].includes(status)) { this.snapshot = null; this.responses = {}; this.contacts.reset(); this.error = "Nie można potwierdzić dostępu. Zaloguj się ponownie."; }
      else {
        entry.status = status >= 400 && status < 500 && ![408,409,429].includes(status) ? "failed" : "uncertain";
        entry.message = entry.status === "failed" ? "Odpowiedź nie została zapisana. Sprawdź treść i odśwież ustalenia przed ponowieniem." : "Nie udało się potwierdzić zapisu. Zachowaliśmy tę próbę; sprawdź ją przed wysłaniem kolejnej odpowiedzi.";
      }
      this.emit(); return;
    }
    if (this.isLive(epoch)) await this.load(itemId);
  }
  async retry(itemId) {
    if (!this.isLive()) return;
    await this.load();
    if (this.isLive() && !this.error && this.responses[itemId]?.status === "uncertain") await this.submit(itemId);
  }
}
