import { create, field, button } from "./common.js";
import { authorizedVideoUrlOf } from "./training-fields.js";

export function exercisePicker(api,{label,name,searchLabel,onPick,enabled=true}) {
  const search=field(label,name,"search"),results=create("div",{className:"training-search-results"});
  const status=create("p",{className:"muted",role:"status","aria-live":"polite"});
  const host=create("div",{className:"training-exercise-picker"});let version=0;
  const query=()=>search.querySelector("input").value.trim();
  const invalidate=()=>{version++;results.replaceChildren();results.setAttribute("aria-busy","false");status.textContent="Wyszukaj ćwiczenia dla nowej frazy.";};
  search.querySelector("input").disabled=!enabled;
  search.addEventListener("input",invalidate);
  const run=async()=>{
    if(!enabled)return;
    const request=++version,phrase=query();results.replaceChildren();
    status.textContent="Wyszukuję ćwiczenia…";results.setAttribute("aria-busy","true");
    const current=()=>enabled && request===version && phrase===query() && host.isConnected;
    try{
      const response=await api.exercises(phrase);
      if(!current())return;
      const rows=response.exercises || response || [];
      for(const exercise of rows){
        const title=exercise.client_name || exercise.name || exercise.name_en || "Ćwiczenie";
        const qualified=exercise.quality_status==="reviewed" && exercise.text_review_status==="reviewed";
        const equipment=Array.isArray(exercise.equipment)?exercise.equipment.join(", "):exercise.equipment;
        const metadata=[equipment?`Sprzęt: ${equipment}`:null,
          exercise.name && exercise.name!==title?`Nazwa katalogowa: ${exercise.name}`:null,
          exercise.name_en && exercise.name_en!==title && exercise.name_en!==exercise.name?`Nazwa EN: ${exercise.name_en}`:null].filter(Boolean).join(" · ");
        const row=create("article",{className:"record","data-exercise-id":exercise.id},[
          button(title,{disabled:!qualified,onclick:()=>{if(current() && row.isConnected)onPick(exercise);}}),
          metadata?create("p",{className:"muted",text:metadata}):null
        ]);
        const instruction=qualified?exercise.client_instruction:null;
        const video=qualified?authorizedVideoUrlOf({training_spec:{exerciseSnapshot:{
          videoReview:exercise.video_review_status,rightsStatus:exercise.rights_status,approvedVideoUrl:exercise.approved_video_url
        }}}):null;
        if(instruction || video){
          const preview=create("details",{},[create("summary",{text:"Podgląd instrukcji i materiału"})]);
          if(instruction)preview.append(create("p",{className:"preserve-lines",text:instruction}));
          if(video)preview.append(create("a",{href:video,text:"Zatwierdzony materiał",target:"_blank",rel:"noopener noreferrer"}));
          row.append(preview);
        }
        if(!qualified)row.append(create("p",{className:"muted",text:"Ćwiczenie wymaga kwalifikacji tekstu."}));
        results.append(row);
      }
      status.textContent=!rows.length?"Brak przejrzanych ćwiczeń pasujących do wyszukiwania.":rows.length>=100?"Pokazano pierwsze 100 wyników. Doprecyzuj frazę.":`Wyniki: ${rows.length}. Wybierz nazwę, aby szybko dodać ćwiczenie.`;
    }catch{
      if(current()){results.replaceChildren();status.textContent="Nie udało się odczytać biblioteki. Sprawdź dostęp.";}
    }finally{if(current())results.setAttribute("aria-busy","false");}
  };
  host.append(search,button(searchLabel,{disabled:!enabled,onclick:run}),status,results);
  return host;
}
