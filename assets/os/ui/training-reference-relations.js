import {create} from './common.js';

/** Projects existing relations only. Never qualifies, imports, or substitutes automatically. */
export function referenceRelations(item,api,{onInspect,labelFor}={}) {
 const section=create('section',{'aria-label':'Warianty i materiały alternatywne'});
 const relations=Array.isArray(item.variantRelations)?item.variantRelations:[];
 if(relations.length){
  const note=create('p',{className:'muted',text:'Robocze relacje. Wybór wariantu wymaga osobnej oceny instrukcji i dopasowania przez trenera.'});
  const list=create('ul');
  for(const relation of relations){
   const id=relation.exercise_id;if(typeof id!=='string')continue;
   const label=api.referenceLabel?.(id)||labelFor?.(id)||id;
   const row=create('li',{},[create('span',{text:`${label} · ${relation.relation} · ${relation.review_state}`})]);
   const inspect=api.inspectExercise||onInspect;
   if(typeof inspect==='function')row.append(create('button',{type:'button',className:'secondary-btn',text:`Otwórz wariant: ${label}`,onclick:()=>inspect(id)}));
   list.append(row);
  }
  section.append(create('details',{className:'details-card'},[
   create('summary',{text:`Powiązane warianty (${list.childElementCount})`}),
   create('div',{className:'details-content'},[note,list])
  ]));
 }
 const alternatives=api.referenceAlternatives?.(item.catalogId)||[];
 if(alternatives.length){
  section.append(create('h4',{text:`Alternatywne materiały (${alternatives.length})`}),create('p',{className:'muted',text:'Osobne pochodzenie i niepotwierdzone prawa. Materiał nie zastępuje instrukcji ani zatwierdzonego wideo.'}));
  for(const alternative of alternatives){
   const note=create('p',{text:`${alternative.name_pl||'Materiał alternatywny'} · ${alternative.license_status||'unconfirmed'}`});
   // Deliberately no embedded video, fetch, or automatic approved URL assignment.
   section.append(note);
  }
 }
 if(typeof api.chooseForPlan==='function')section.append(create('button',{type:'button',className:'secondary-btn',text:'Przygotuj w planie',disabled:item.textReviewStatus!=='reviewed',onclick:()=>api.chooseForPlan(item.id)}));
 return section;
}

/** Keep relation navigation and expansion state on the existing guarded catalog path. */
export function catalogNavigationOptions(item, { items, searchInput, queueOnlyInput, invalidate, refresh, expandedIds }) {
  return {
    labelFor: id => items.find(row => row.catalogId === id)?.name,
    onInspect: id => {
      searchInput.value = id; queueOnlyInput.checked = false;
      if (invalidate()) refresh(0);
    },
    expanded: expandedIds.has(item.id),
    onToggle: (id, open) => { if (open) expandedIds.add(id); else expandedIds.delete(id); }
  };
}
