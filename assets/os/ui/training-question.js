import { ClientContactController } from "../client-contact-controller.js";
import { clientContactForm } from "./client-contact.js";
import { create, clear } from "./common.js";

// Reuse the existing contact controller/receipt/RPC, scoped to this form so a
// question never destroys unsaved series elsewhere in the training workspace.
export function trainingQuestion(repository,plan,item,initialPortal=null) {
  const host=create("div",{className:"training-question"});
  const portal={repository,disposed:false,snapshot:initialPortal || {homePlan:{id:plan.id,items:[item]}},responses:{},makeId:()=>crypto.randomUUID()};
  const contacts=new ClientContactController(portal);
  portal.emit=()=>{
    if(!host.isConnected && host.childNodes.length)return;
    clear(host);host.append(clientContactForm(item,{snapshot:portal.snapshot,contactStates:contacts.states,
      onStartContact:id=>contacts.start(id),onCancelContact:id=>contacts.cancel(id),
      onContactDraft:(id,text)=>contacts.draft(id,text),onSendContact:(id,text)=>contacts.submit(id,text),onRetryContact:id=>contacts.retry(id)}));
  };
  portal.load=async()=>{portal.snapshot=await repository.getClientPortalSnapshot();contacts.reconcile(portal.snapshot);portal.emit();};
  portal.emit();return host;
}
