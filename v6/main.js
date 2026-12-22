
"use strict";
const $=s=>document.querySelector(s), $$=s=>Array.from(document.querySelectorAll(s));
const reduced=matchMedia("(prefers-reduced-motion: reduce)");
function moveTo(s,focus=false){
 const el=$(s);if(focus)el.focus({preventScroll:true});
 el.scrollIntoView({behavior:reduced.matches?"instant":"smooth",block:"start"});
}
function enter(s){const el=$(s);el.classList.remove("turn");void el.offsetWidth;el.classList.add("turn")}
function choose(sel,key,value){$$(sel).forEach(b=>b.setAttribute("aria-pressed",b.dataset[key]===String(value)))}
function opt(data,key){return data.map((x,i)=>`<button data-${key}="${i}" aria-pressed="${i===0}">${x}</button>`).join("")}
const menu=$("#menuToggle"),nav=$("#nav");
function closeMenu(){nav.classList.remove("open");menu.setAttribute("aria-expanded","false");menu.setAttribute("aria-label","Otwórz menu")}
menu.onclick=()=>{if(nav.classList.contains("open"))closeMenu();else{nav.classList.add("open");menu.setAttribute("aria-expanded","true");menu.setAttribute("aria-label","Zamknij menu");nav.querySelector("a").focus({preventScroll:true})}};
nav.onclick=closeMenu;
document.addEventListener("keydown",e=>{if(e.key==="Escape"&&nav.classList.contains("open")){closeMenu();menu.focus()}});
document.addEventListener("click",e=>{if(!e.target.closest("#header"))closeMenu()});
document.addEventListener("focusin",e=>{if(!e.target.closest("#header"))closeMenu()});
matchMedia("(min-width:951px)").onchange=closeMenu;
function modal(id){closeMenu();$(id).showModal();$(id).scrollTop=0}
$$("dialog").forEach(d=>{d.querySelector(".close").onclick=()=>d.close();d.addEventListener("click",e=>{
 const b=d.getBoundingClientRect();if(e.target===d&&(e.clientX<b.left||e.clientX>b.right||e.clientY<b.top||e.clientY>b.bottom))d.close()
})});
const questions=[
 ["Chcę wrócić do czegoś, co lubię.","Do jakiej konkretnej chwili chcesz wrócić? Opowiedz mi o ostatniej próbie i o tym, gdzie się zatrzymałaś lub zatrzymałeś."],
 ["Brakuje mi pewności przy zwykłym ruchu.","Pomyśl o jednej czynności, przy której prosisz dziś o pomoc. Co budzi największą obawę? Możemy zacząć od rozmowy, bez pokazywania ruchu."],
 ["Nie wiem, jak znaleźć czas.","Przejdźmy razem przez jeden dzień. Kiedy masz chwilę dla siebie? Co trzeba zostawić w spokoju, żeby wystarczyło też czasu na odpoczynek?"]
];
$("#openers").innerHTML=opt(questions.map(x=>x[0]),"opener");

let enquiry=0,reason=0;
function opening(i){
 reason=i;choose("[data-opener]","opener",i);
 const route=[
 ["Co Cię sprowadza?",questions[i][1],"Czy to dla mnie?"],
 ["Czy mogę Ci pomóc?",["Pytam o ostatnią próbę i to, co Cię zatrzymało. Razem sprawdzamy, czy praca nad ruchem odpowiada Twojemu celowi.","Możemy zacząć od rozmowy. Jeśli najpierw potrzebna jest ocena specjalisty, zatrzymujemy się na tym kroku.","Przyglądamy się Twojemu dniowi. Sprawdzamy, czy jest miejsce na współpracę bez rezygnowania z odpoczynku."][i],"Ocena Startowa"],
 ["Pierwsze spotkanie","Jeżeli obie strony widzą sens współpracy, proponuję Ocenę Startową. Obejmuje rozmowę, odpowiednio dobrane próby i omówienie wniosków. Proponowane 250 zł. Cena i czas do potwierdzenia. Możesz na tym poprzestać.","Co po wizycie?"],
 ["Między wizytami","Przed podjęciem decyzji uzgadniamy zakres, koszt i sposób kontaktu. Ustalamy osobno terminy treningów i terminy rozmów o planie. Możesz korzystać z kartki, aplikacji lub obu.","Po 12 tygodniach"],
 ["Review i dalsza praca","Po około 12 tygodniach wrócimy do Twojego celu. Omówimy zmiany, pytania i kolejną dawkę ruchu. Możesz kontynuować, zmienić rytm spotkań albo zrobić przerwę.","Przejdź do historii"]
 ];
 const [heading,text,button]=route[enquiry];
 $("#contactHeading").textContent=heading;$("#openers").hidden=!!enquiry;
 $("#reply").innerHTML=`<strong>Damian · ${enquiry+1} z 5</strong><br>${text}`;
 $("#cNext").textContent=button;$("#cBack").disabled=!enquiry;
}
function contactStep(i){
 enquiry=i;opening(reason);$("#contact").scrollTop=0;$("#contactHeading").tabIndex=-1;$("#contactHeading").focus({preventScroll:true})
}
$$("[data-opener]").forEach((el,i)=>el.onclick=()=>opening(i));opening(0);
$$("[data-contact]").forEach(el=>el.onclick=()=>{enquiry=0;opening(0);modal("#contact")});
$("#contact a").onclick=()=>$("#contact").close();
$("#cBack").onclick=()=>contactStep(enquiry-1);
$("#cNext").onclick=()=>{
 if(enquiry<4)return contactStep(enquiry+1);
 $("#contact").close();scenario=0;setPerson(reason);
 $("#historie").tabIndex=-1;moveTo("#historie",true);
};
if(location.hash==="#kontakt-demo")modal("#contact");

const visits=[
 ["Rozmowa","Od jakiej sytuacji zaczniemy?","Nie musisz być w formie. Możemy zacząć od rozmowy. Opowiedz o chwili, do której chcesz wrócić."],
 ["Twój cel","Co będzie dla Ciebie różnicą?","Pytam o dotychczasowe próby, Twoje obawy i czas na ruch. Ustalamy, czy cel to dłuższa trasa, spokojniejsze zejście czy możliwość wspólnego wyjścia."],
 ["Obserwacja","Sprawdzamy jedną rzecz.","Jeśli najwięcej obaw budzi zejście, możemy obejrzeć krok z niskiego stopnia przy poręczy. Możemy też porównać, kiedy potrzebujesz podparcia. Każdy pomiar ma odpowiadać na konkretne pytanie."],
 ["Wnioski","Co już wiemy?","Rozróżniamy to, co udało się zaobserwować, od tego, co wciąż wymaga wyjaśnienia. Stopień w studiu to inne warunki niż mokre kamienie. Nie wyciągam z jednej próby wniosku o całym szlaku."],
 ["Dalej","Z czym wyjdziesz?","Omawiamy wnioski i następny krok. Możesz otrzymać podsumowanie, kartę z ustaleniem lub fragment przewodnika. Czasem najlepszym krokiem będzie konsultacja z odpowiednim specjalistą."]
];
let v=0;
$("#visitSteps").innerHTML=opt(visits.map(x=>x[0]),"visit");
function visit(i){v=i;choose("[data-visit]","visit",i);$("#visitView").innerHTML=`<h3>${visits[i][1]}</h3><p>${visits[i][2]}</p>`;$("#vNum").textContent=`0${i+1} / 05`;$("#vPrev").disabled=i===0;$("#vNext").disabled=i===4;enter("#visitView")}
$$("[data-visit]").forEach((el,i)=>el.onclick=()=>visit(i));
$("#vNext").onclick=()=>visit(Math.min(v+1,4));$("#vPrev").onclick=()=>visit(Math.max(v-1,0));visit(0);
// Wczytuj cięższe fotografie dopiero przed odpowiednią sekcją.
function whenNear(el,fn){
 if(!("IntersectionObserver" in window)){fn();return}
 const io=new IntersectionObserver(entries=>{
  if(entries.some(entry=>entry.isIntersecting)){io.disconnect();fn()}
 },{rootMargin:"600px"});
 io.observe(el)
}
whenNear($("#kontakt"),()=>$("#kontakt").classList.add("ready"));

const aims=[
 ["Chodzić po górach","Na szlaku","outdoor","Damian na górskim punkcie widokowym",0,["Dojść z siostrą do schroniska.","Samodzielnie wybrać drogę przez przełęcz.","Pokazać bliskiej osobie ulubioną dolinę."],"Siła nóg na podejściu, równowaga przy zejściu i zapas energii na powrót."],
 ["Podróżować","W drodze","szlak","Damian na górskim szlaku",1,["Wsiąść z walizką do pociągu.","Pojechać w odwiedziny do przyjaciół.","Samemu wybierać cel podróży."],"Podniesienie bagażu, przeniesienie go po schodach i odpoczynek na przesiadce."],
 ["Bawić się z wnukami","Z rodziną","swiatlo","Słońce między drzewami",2,["Wstać z podłogi po zabawie.","Ruszyć na rowerowy piknik z wnukami.","Wciąż mieć siłę na rodzinne wyprawy."],"Swobodne wstawanie, zmiana kierunku i wysiłek, po którym zostaje energia dla bliskich."],
 ["Robić zakupy","Po swojemu","las-sciezka","Droga w lesie",1,["Przynieść zakupy do kuchni.","Zrobić obiad dla całej rodziny.","Decydować, co zrobię samodzielnie."],"Siła chwytu, odkładanie torby i równowaga na schodach. Proszenie o pomoc też jest wyborem."],
 ["Uprawiać sport","Dla przyjemności","lake","Pływak w leśnym jeziorze",2,["Wrócić na basen po pracy.","Spotykać się z ekipą na pływaniu.","Pływać dla przyjemności we własnym tempie."],"Wydolność, rytm oddechu i odpoczynek po wysiłku. Sprawdzimy, jak czujesz się dzień później."],
 ["Spacerować","Wśród ludzi","korony","Korony drzew widziane z dołu",0,["Dojść pieszo na próbę chóru.","Wciąż pomagać w sąsiedzkim ogrodzie.","Wychodzić na spotkania, kiedy chcę."],"Równowaga na chodniku i wytrzymałość potrzebna na całą drogę. Ważne, by zostały siły na samo spotkanie."]
];
const life=["Zwykły tydzień","Mało czasu","Zmęczenie","Zmiana w życiu"];
const prompts=["Od której części warto zacząć?","Którą część zmieścimy w krótszym dniu?","Gdzie przyda się przerwa, żeby zostały siły na powrót?","Co chcesz zachować, gdy zmieni się Twój rytm dnia?"];
const choicesOf=a=>a.map((s,i)=>`<option value="${i}">${s}</option>`).join("");
$("#years").innerHTML=opt(["Za 10 lat","Za 20 lat","Za 30 lat"],"year");
$("#aspire").innerHTML=choicesOf(aims.map(a=>a[0]));
$("#context").innerHTML=choicesOf(life);
let years=0;
function aspire(){
 const i=+$("#aspire").value,c=+$("#context").value;
 const [,word,img,alt,id,titles,ability]=aims[i];
 choose("[data-year]","year",years);
 $("#futureYears").textContent="Za "+(years+1)*10+" lat";
 $("#futureWord").textContent=word;
 $("#prospect").innerHTML=`<h3>${titles[years]}</h3><p>${ability}</p><p class="reflect">${prompts[c]}</p>`;
 const photo=$("#yearImg");
 if(!photo.hasAttribute("src")&&!i)whenNear(photo,()=>{if(!photo.hasAttribute("src"))photo.src=photo.dataset.src});
 else photo.src="assets/"+img+".webp";
 photo.alt=alt;
 photo.style.objectPosition=(i===0?["20% 50%","27% 64%","15% 54%"]:["50% 50%","55% 60%","46% 46%"])[years];
 $(".year-image").style.setProperty("--sun",["22%","48%","78%"][years]);
 $("#seeCase").textContent="Zobacz przykład · historia "+["Ewy","Marka","Joanny"][id]+" →";
 $("#seeCase").onclick=e=>{e.preventDefault();scenario=c;setPerson(id);goStep(c?2:0)};
 enter("#prospect");
}
$$("[data-year]").forEach((e,i)=>e.onclick=()=>{years=i;aspire()});
$("#aspire").onchange=aspire;$("#context").onchange=aspire;aspire();

const lessons=[
 [1,6,"Sprawność to niezależność","To, co ważne w codziennym życiu, wyznacza kierunek pracy. Warto nazwać jedną konkretną sytuację.","Jaką jedną czynność chcesz zachować na kolejne lata?"],
 [3,13,"Mięśnie. Twój kapitał na przyszłość.","O sile można rozmawiać na przykładzie zwykłych czynności, takich jak wstawanie i niesienie rzeczy.","Która czynność byłaby przyjemniejsza, gdyby kosztowała Cię mniej wysiłku?"],
 [6,16,"Spacer i codzienna aktywność","Droga do sklepu czy wyjście z bliską osobą też są częścią tygodnia, który warto omówić z trenerem.","Gdzie w Twoim dniu naturalnie mieści się ruch?"],
 [7,17,"Przerwij siedzenie","Przerwę można połączyć z wydarzeniem, które już ma stałe miejsce w kalendarzu.","Jaki moment dnia sprzyja krótkiej przerwie?"],
 [9,19,"Siedem ruchów","Pojedyncza obserwacja pozwala lepiej sformułować pytanie o konkretny ruch w domu.","Który codzienny ruch chcesz wykonywać z większą swobodą?"],
 [10,20,"Jak rozumieć RPE?","To, jak odczuwasz wysiłek, wnosi do rozmowy więcej niż samo policzenie powtórzeń.","Jak opisałbyś ostatnią serię bez używania liczb?"],
 [11,21,"Jak rozpoznać postęp?","Czasem zadanie pozostaje takie samo, a wykonanie go wymaga mniej uwagi lub pomocy.","Który rodzaj postępu jest dla Ciebie najbardziej wartościowy?"],
 [13,24,"Sztuka regeneracji","To, co dzieje się po spotkaniu, również pomaga zdecydować o kolejnym kroku.","Jak czujesz się podczas zwykłych czynności dzień po treningu?"],
 [24,37,"Plan na trudniejszy dzień","Wcześniejsza rozmowa o przeszkodzie pozwala ustalić wersję działania na dzień z mniejszą ilością czasu.","Jaką prostszą wersję planu warto wspólnie uzgodnić?"],
 [25,38,"Powrót po przerwie","Po przerwie przyglądamy się obecnej sytuacji. Nie musisz nadrabiać zaległości.","Co warto uwzględnić, zanim wrócisz do swojego rytmu?"],
 [26,40,"Znaczenie relacji i wsparcia","Druga osoba może towarzyszyć Ci w działaniu lub po prostu wysłuchać.","Jakiego rodzaju wsparcie pomaga Ci najbardziej?"],
 [30,44,"Zrozum swój postęp","Wracamy do pierwszego pytania i sprawdzamy, co zmieniło się w codziennym życiu.","Co w Twoim życiu jest teraz inne i co chcesz robić dalej?"]
];


const stages=["Ocena Startowa","Plan","Tydzień 4","Tydzień 8","Review","Dalej"];
const modes=["Zwykły tydzień","Brak czasu","Zmęczenie","Zmiana w życiu"];
const atEight=[
 ["Sucha ścieżka i mokry żwir stawiają inne wymagania. Wybór dnia i drogi powrotnej ma znaczenie.","Pochylnia sprawdza się przy zakupach. Jest za krótka, by ocenić dłuższe zejście.","Po konsultacji można wrócić do krótkiego wyjścia o lepszej porze. Na zejścia jeszcze za wcześnie.","Droga jest już znajoma. Teraz o swobodzie wyboru decyduje tempo grupy."],
 ["Z bagażnikiem Marek sobie poradził. Drzwi wymagają osobnego przygotowania.","Sposób pakowania działa, jeśli mała torba jest na miejscu.","Wolny poranek pozwoli powtórzyć próbę w podobnych warunkach, bez ryzyka po zmianie.","Drugie drzwi oznaczają kolejną zmianę chwytu. Warto rozłożyć tę czynność na części."],
 ["To ważne, że propozycja wyszła od córki. Drugie wyjście może zostać dobrowolne.","Droga na autobus jest częścią każdego powrotu. Alejka zależy od pogody i czasu oczekiwania.","Weekend daje im czas dla siebie bez odbierania godzin snu.","Córka wybrała i termin, i wspólny cel. Teraz warto sprawdzić, czy to wygodne również dla Joanny."]
];
const followUp=[
 ["Jakie podłoże i tempo były wygodne w drodze powrotnej?","Którą część drogi udało się zmieścić w przerwie?","Co warto omówić po konsultacji, zanim wrócimy do wyjść?","Kto wybierał drogę i miejsce powrotu?"],
 ["Gdzie potrzebna była wolna ręka lub miejsce na odłożenie torby?","Co pomogło oddzielić lekkie zakupy, kiedy zabrakło czasu?","Jak różni się poczucie pewności rano i po pracy?","Gdzie przydała się pomoc lub wolna ręka?"],
 ["Czy po drodze dało się swobodnie rozmawiać?","Który odcinek powrotu nie wymagał dodatkowego czasu?","Kiedy był czas na odpoczynek bez skracania snu?","Który pomysł obie chciałyście powtórzyć?"]
];
let person=0, step=0, scenario=0, art="paper";
$(".people").innerHTML=people.map((p,i)=>`<button data-person="${i}" aria-pressed="${!i}"><img src="assets/${p.pic}.webp" alt="" loading="lazy"><small>${p.name} · ${p.age} lat</small><strong>${p.title}</strong></button>`).join("");
$("#situations").innerHTML=opt(modes,"scenario");
$("#stageNav").innerHTML=opt(stages,"step");
function current(){
 const p=people[person], x=p.paths[scenario];
 const signal=[p.start,x.life,x.s4,x.s8,x.evidence,x.insight][step];
 const meaning=[x.life,x.first,x.why,atEight[person][scenario],x.insight,x.next][step];
 const plan=[p.test+" "+x.first,x.plan,x.a4,x.a8,x.next,x.check][step];
 const question=step<2?p.question:followUp[person][scenario];
 const waiting=step===2&&scenario===2&&person<2;
 const reserve=step===1?x.alt:step===2&&person===2&&scenario>1?"Bez dodatkowych zadań do kolejnej rozmowy.":waiting?"Bez dodatkowych prób do czasu wyjaśnienia sytuacji.":step===2||step===3?p.stop:"";
 const lessonNo=[p.intro,x.lesson,x.lesson,scenario===2&&person===0?25:x.lesson,30,1][step];
 const lesson=lessons.find(l=>l[0]===lessonNo);
 const phase=["Co sprawdzamy","Ustalenie z Damianem","Decyzja Damiana","Zmiana w planie","Kolejny krok","Kiedy wrócimy do tematu"][step];
 const title=["Pierwsza rozmowa","Pierwszy plan","Co przeszkadza?","Co się zmieniło?","Po około 12 tygodniach","Co dalej?"][step];
 const motion=training(person,scenario,step);
 const tag=modes[scenario]+" · "+stages[step]+(step>0&&step<4?" · "+motion.version:"");
 return {p,x,signal,meaning,plan,question,reserve,lesson,phase,title,motion,row:course[person][scenario],tag};
}
function draw(){
 const {p,x,signal,meaning,plan,phase,title}=current();
 choose("[data-person]","person",person);choose("[data-step]","step",step);choose("[data-scenario]","scenario",scenario);
 $("#story").innerHTML=`<div><p class="label">${p.name} · ${p.age} lat &nbsp; / &nbsp; ${step+1} z 6 · Fikcja</p><h3>${title}</h3>
 <p><b>Cel</b> · ${p.goal}</p><p>${step===0?p.base:step===1?x.first:meaning}</p></div>
 <div><p class="label">${["Na początku","Sytuacja","Po 4 tygodniach","Po 8 tygodniach","Obserwacje","Co ma znaczenie"][step]}</p><p>${[0,2,3].includes(step)?`„${signal}”`:signal}</p>
 ${step===0?`<p>${meaning}</p>`:""}<div class="coach"><p class="label">${phase}</p><p>${plan}</p></div></div>`;
 $("#work").innerHTML=movement(current());
 $("#prev").disabled=!step;
 $("#next").innerHTML=`${stages[step+1]||"Materiały"} <i class="arr"></i>`;
 enter("#story>div:last-child");material();
}
function setPerson(i){person=i;step=0;showTab("paper");draw()}
$$("[data-person]").forEach((el,i)=>el.onclick=()=>{setPerson(i);moveTo("#path",true)});
$$("[data-scenario]").forEach((el,i)=>el.onclick=()=>{scenario=i;draw();moveTo("#path")});
function goStep(i){
 step=i;draw();
 if(!document.activeElement?.hasAttribute("data-step"))$(`[data-step="${i}"]`).focus({preventScroll:true});
 moveTo("#stageNav")
}
$$("[data-step]").forEach((el,i)=>el.onclick=()=>goStep(i));
$("#seeDocs").onclick=()=>{showTab(step>=4?"review":"paper");moveTo(".tabs");$("#tab-"+art).focus({preventScroll:true})};
$("#toStage").onclick=()=>moveTo("#path",true);
$("#prev").onclick=()=>goStep(Math.max(0,step-1));
$("#next").onclick=()=>{if(step<5)goStep(step+1);else{showTab("review");moveTo("#materialy");$("#tab-review").focus({preventScroll:true})}};
const field=(label,content)=>`<p><b>${label}</b>${content}</p>`;

const seal=`<p class="label"><svg aria-hidden="true" class="seal"><use href="#rings"/></svg>Studio Las · fikcyjny przykład</p>`;
const pending=[
 "Po obserwacji zdecydujemy, czy i od jakiej pracy zacząć.",
 "Nie znamy jeszcze reakcji na pierwszy plan. Wrócimy do niej w rozmowie.",
 "Nie wiadomo, jak sprawdzi się korekta. Następna decyzja po informacji o reakcji.",
 "Przed podsumowaniem sprawdzimy, jak zmiana działa w codziennym życiu.",
 "Obserwacje dotyczą tylko opisanych warunków. Kolejna próba wymaga uzgodnienia.",
 "Nie znamy reakcji na dalszą dawkę. Kolejna zmiana zależy od rozmowy z trenerem."
];
function movement(d){
 if(!step)return "";
 const m=d.motion;
 const names=["Siła nóg i kontrola zejścia","Podnoszenie i przenoszenie","Wydolność i odpoczynek"];
 return `<div class="practice"><p class="label">${names[person]} · ${m.title}</p>
 <div class="contrast">${m.before?`<section><b>Przed zmianą</b><p>${m.before}</p></section><section><b>Reakcja</b><p>${m.response}</p></section>`:""}
 <section class="active-dose"><b>${step===1?"Pierwsza dawka":step<4?"Po korekcie":"Dalsza dawka"}</b><p>${m.dose}</p></section></div>
 <small>Przykład fikcyjny. Trening dobrany wyłącznie do tej historii.</small></div>`;
}
function review(d){
 const {p,x,motion:m,plan}=d;
 const entry=(n,title,body)=>step>=n?field(title,body):"";
 return `${seal}<h4>${step<4?"Przed Review":step===4?"Review":"Po Review"} / ${p.name}, ${p.age} lat</h4>
 <p>${d.tag}</p><hr>
 ${field("Cel",p.goal)}${field("Punkt wyjścia",p.base)}
 ${entry(1,"Pierwsza dawka",d.row[0])}
 ${entry(2,"Tydzień 4 · reakcja i korekta",d.row[1]+" "+d.row[2])}
 ${entry(3,"Tydzień 8 · reakcja i korekta",d.row[3]+" "+d.row[4])}
 ${entry(4,"Około 12. tygodnia · obserwacja",x.evidence+" "+d.row[5])}
 ${entry(4,"Znaczenie dla celu",x.insight)}
 ${step<4?field("Co wiadomo teraz",step===0?x.first:step===1?x.life:step===2?x.why:atEight[person][scenario]):""}
 <hr>${field(step===0?"Obserwacja z Damianem":step===5?"Kolejna rozmowa":"Obecne ustalenie",plan)}
 ${entry(4,"Następna dawka",m.dose)}
 ${step===4?field("Do omówienia",x.check):""}
 ${field("Co pozostaje otwarte",pending[step])}`;
}
function paper(d){
 const {p,phase,plan,question,reserve,tag,motion:m}=d;
 return `${seal}<h4>${step===0?"Karta rozmowy":step>3?"Dalsze ustalenia":"Tygodniówka"} / ${p.name}</h4>
 <p>${tag}</p><hr>
 ${field("Cel",p.goal)}${field(phase,plan)}
 ${step?field("Z Damianem",m.dose):""}
 ${reserve?field(step===1?"Prostszy wariant":"Ważne",reserve):""}
 <hr>${field("Do rozmowy",question)}<p class="lines">Moja notatka</p>`;
}

function material(){
 const d=current(),{p,x,signal,meaning,plan,lesson,phase,question}=d;
 
 $("#which").textContent=p.name+" · "+d.tag+" · Przykład";
 const doc=art==="review"?review(d):paper(d);
 const parts={
 paper:[doc,step===0?"Od tego zaczynamy.":step>3?"Na następną rozmowę.":"Kartka na ten tydzień.",step===0?"Najpierw ustalamy, co jest ważne i czego jeszcze nie wiemy. Tygodniówka pojawi się po uzgodnieniu planu.":"To, co wspólnie ustaliliśmy, możesz zabrać do domu. Wystarczy ołówek, żeby dodać własną uwagę.",`<button class="textlink" id="print">Drukuj kartę lub zapisz PDF <i class="arr down"></i></button>`],
 app:[`<p class="label">Studio Las OS · fikcyjny przykład</p><h4>${p.name} / ${stages[step]}</h4><div class="screen">${field(phase,plan)}${d.reserve?field(step===1?"Prostszy wariant":"Ważne",d.reserve):""}</div>${step?`<div class="screen">${field("Z Damianem",d.motion.dose)}</div>`:""}${field("Do rozmowy",question)}`,"Jedna wersja planu.","Możesz przekazać krótki sygnał o wysiłku. Rozmowa może też zostać między nami. Na ekranie widzisz tylko ustalenia.","<p class='notice'>Podgląd fikcyjnego wpisu. Bez logowania i zapisu.</p>"],
 guide:[`<p class="label">Fikcyjny przykład · lekcja ${lesson[0]}</p><h4>${lesson[2]}</h4><p>${lesson[3]}</p><hr>${field("Pytanie z przewodnika",`„${lesson[4]}”`)}`,"Lekcja do rozmowy.",question,`<button class="textlink" id="guideLink">Otwórz lekcję ${lesson[0]} <i class="arr down"></i></button>`],
 review:[doc,step<4?"Przed podsumowaniem.":"Pora na decyzję.",step<4?"To zapis obecnego etapu. Pełny przykład pojawi się po wybraniu Review około 12. tygodnia.":"Po około 12 tygodniach wracamy do celu. Wybieramy, co kontynuować, zmienić lub odłożyć.",`<button class="textlink" id="print">Drukuj ${step<4?"stan na dziś":"Review"} lub zapisz PDF <i class="arr down"></i></button>`]
 };
 const [item,heading,detail,extra]=parts[art];
 $("#printRoot").innerHTML=`<article class="print-doc">${doc}</article>`;
 $("#material").setAttribute("aria-labelledby","tab-"+art);
 $("#material").innerHTML=`<article class="artifact${art==="app"?" phone":""}">${item}</article>
 <div class="material-copy${art==="review"?" review-copy":""}"><h4>${heading}</h4><p>${detail}</p>${art==="guide"?field("Wybrany etap · "+stages[step],plan):""}${extra}</div>`;
 if($("#print"))$("#print").onclick=()=>window.print();
 if($("#guideLink"))$("#guideLink").onclick=()=>{openLesson(lessons.indexOf(lesson));$("#libraryBack").hidden=false;moveTo("#reader",true)};
}
const tabs=$$("[data-art]");
function showTab(a){
 art=a;
 for(const t of tabs){const on=t.dataset.art===art;t.setAttribute("aria-selected",on);t.tabIndex=on?0:-1}
 material()
}
tabs.forEach((t,i)=>{
 t.onclick=()=>{showTab(t.dataset.art);moveTo(".tabs")};
 t.onkeydown=e=>{
  const j={ArrowRight:(i+1)%4,ArrowLeft:(i+3)%4,Home:0,End:3}[e.key];
  if(j===undefined)return;e.preventDefault();tabs[j].focus({preventScroll:true});tabs[j].click();
 }
});
draw();showTab(art);
let idx=0;
$("#lesson").innerHTML=lessons.map(([n,,title],i)=>`<option value="${i}">${n}. ${title}</option>`).join("");
function openLesson(i){
 idx=i; const [num,pg,title,body,q]=lessons[i];
 $("#lesson").value=String(i);
 $("#excerpt").innerHTML=`<p class="label">Lekcja ${num} · strona ${pg}</p><h3>${title}</h3><p>${body}</p><blockquote>„${q}”</blockquote><small>Oryginalne pytanie z przewodnika. Wprowadzenie w skrócie.</small>`;
 $("#lPrev").disabled=i===0;$("#lNext").disabled=i===lessons.length-1;
 $("#lNum").textContent=`${i+1} z ${lessons.length}`;enter("#excerpt")
}
$("#lesson").onchange=e=>{openLesson(Number(e.target.value));moveTo("#reader")};
$("#lPrev").onclick=()=>{openLesson(idx-1);moveTo("#reader",true)};
$("#lNext").onclick=()=>{openLesson(idx+1);moveTo("#reader",true)};
$("#libraryBack").onclick=()=>{showTab("guide");moveTo(".tabs");$("#tab-guide").focus({preventScroll:true})};
openLesson(0);
$$("[data-zoom]").forEach(b=>b.onclick=()=>modal("#zoom"));

const skills=[
 ["Ruch","Magister wychowania fizycznego · AWF Warszawa","Przy zejściu ze stopnia patrzę, kiedy potrzebujesz podparcia. Tak wybieram punkt wyjścia do pracy nad równowagą."],
 ["Wysiłek","Trening funkcjonalny · kurs PFS","Gdy torba wymyka się z ręki, sprawdzamy ustawienie uchwytu, zanim zwiększymy ciężar."],
 ["Rozmowa","Komunikacja · udział w szkoleniu IS–PIB","Pytam, co zostało z sił po powrocie do domu. Czasem wspólnie skracamy spacer, żeby zachować czas na odpoczynek."]
];
$("#expert").innerHTML=opt(skills.map(e=>e[0]),"skill");
function skill(i){
 choose("[data-skill]","skill",i);
 $("#skill").innerHTML=`<p><b>${skills[i][1]}</b></p><p>${skills[i][2]}</p>`;
 enter("#skill");
}
$$("[data-skill]").forEach((el,i)=>el.onclick=()=>skill(i));skill(0);
const scenes=[
 ["Przyjazd","swiatlo","Światło między drzewami","Otoczenie · fotografia","Droga przez las.","Przed spotkaniem chcę przekazać Ci wskazówki dojazdu. Na miejscu będzie czas, żeby spokojnie przejść od codziennego pośpiechu do rozmowy."],
 ["Parking","bryla","Koncepcja budynku w lesie","Budynek · wizualizacja koncepcyjna AI","Tuż przy studiu.","Planuję bezpłatny parking. Przed przyjazdem wyjaśnię, gdzie zostawić samochód i jak dojść do wejścia. Dokładny układ jest w przygotowaniu."],
 ["Wejście","rzut","Fragment roboczego rzutu budynku","Rzut roboczy · dokumentacja właściciela","Jedna osoba naraz.","Chcę powitać Cię osobiście, pokazać miejsce na rzeczy i zaproponować wodę. Planuję prywatne spotkania bez tłumu i przypadkowych obserwatorów."],
 ["Rozmowa","sala","Koncepcja wnętrza wśród drzew","Wnętrze · wizualizacja koncepcyjna AI","Chwila dla Ciebie.","Planuję spokojne miejsce, żeby usiąść i porozmawiać. Możesz też wybrać chwilę ciszy. Nie musisz tłumaczyć, dlaczego chcesz zachować coś dla siebie."],
 ["Trening","sala","Koncepcja przestrzeni do ruchu","Wnętrze · wizualizacja koncepcyjna AI","W Twoim tempie.","Na sali będziemy pracować we dwoje. Pokażę ruch i wyjaśnię jego sens. W razie zmiany samopoczucia zrobimy przerwę i zdecydujemy, co dalej."],
 ["Wyjście","korony","Korony drzew nad leśną ścieżką","Otoczenie · fotografia","Spokojny powrót.","Planuję czas na oddech i prysznic. Chcę zapewnić ręczniki i podstawowe kosmetyki. Przed wyjściem podsumujemy jedno ustalenie i to, kiedy do niego wrócimy."]
];
let tourStep=0;
$(".views").innerHTML=opt(scenes.map(x=>x[0]),"view");
function scene(i){
 tourStep=i;choose("[data-view]","view",i);
 const [name,img,alt,label,title,desc]=scenes[i];
 $("#kind").textContent=label;$("#scene").alt=alt;$("#scene").src="assets/"+img+".webp";
 $("#scene").classList.toggle("blueprint",img==="rzut");
 $("#scene").style.objectPosition=i===4?"75% center":"center";
 $("#tourInfo").innerHTML=`<p class="label">Plan wizyty · ${name}</p><h3>${title}</h3><p>${desc}</p>`;
 $("#sNum").textContent=`0${i+1} / 06`;
 $("#sPrev").disabled=i===0;$("#sNext").disabled=i===5;
 enter("#tourInfo");enter("#scene");
}
$$("[data-view]").forEach((el,i)=>el.onclick=()=>{scene(i);moveTo("#tour")});
$("#sPrev").onclick=()=>scene(Math.max(0,tourStep-1));$("#sNext").onclick=()=>scene(Math.min(5,tourStep+1));scene(0);

const film=$("#film");
$("#openFilm").onclick=()=>{if(!film.poster)film.poster=film.dataset.poster;modal("#cinema");film.play().catch(()=>{film.controls=true})};
$("#cinema").onclose=()=>film.pause();
const scenic=$(".scenery");
const motion=$("#motion");
motion.onclick=()=>{
 const stop=scenic.classList.toggle("paused");
 motion.setAttribute("aria-pressed",stop);
 motion.setAttribute("aria-label",stop?"Wznów ruch tła":"Wstrzymaj ruch tła");
 motion.firstElementChild.textContent=stop?"▷":"Ⅱ";depth()
};
for(let i=1;i<=16;i++){
 const dot=document.createElement("i");
 dot.style.cssText=`--x:${i*13%95}%;--y:${i*29%90}%;--t:${10+i%6}s;--delay:-${i%11}s`;
 $(".dust").append(dot);
}
function depth(){
 const y=window.scrollY;
 if(y>innerHeight*1.5)return;
 scenic.style.setProperty("--shift",reduced.matches||scenic.classList.contains("paused")||innerWidth<850?"0px":Math.round(y*.09)+"px")
}
reduced.addEventListener("change",depth);
window.addEventListener("scroll",depth,{passive:true});window.addEventListener("resize",depth);depth();

let audioCtx=null,birdTimer=null;
const sound=$("#sound");
async function stopSound(){clearInterval(birdTimer);
birdTimer=null;
if(audioCtx){try{await audioCtx.close()}catch{}audioCtx=null}sound.setAttribute("aria-pressed","false");
sound.setAttribute("aria-label","Włącz syntetyczny dźwięk natury");
$("#soundLabel").textContent="Dźwięk wyłączony";
}
sound.onclick=async()=>{if(audioCtx){await stopSound();
return}try{audioCtx=new (window.AudioContext||window.webkitAudioContext)();
await audioCtx.resume();
const buffer=audioCtx.createBuffer(1,audioCtx.sampleRate*3,audioCtx.sampleRate),d=buffer.getChannelData(0);
let last=0;
for(let i=0;
i<d.length;
i++){last=(last+.025*(Math.random()*2-1))/1.025;
d[i]=last*4}const src=audioCtx.createBufferSource(),filter=audioCtx.createBiquadFilter(),gain=audioCtx.createGain();
src.buffer=buffer;
src.loop=true;
filter.type="lowpass";
filter.frequency.value=720;
gain.gain.value=.18;
src.connect(filter).connect(gain).connect(audioCtx.destination);
src.start();
birdTimer=setInterval(()=>{if(!audioCtx||document.hidden)return;
let now=audioCtx.currentTime,o=audioCtx.createOscillator(),g=audioCtx.createGain();
o.frequency.setValueAtTime(1750+Math.random()*1000,now);
o.frequency.exponentialRampToValueAtTime(2500,now+.12);
o.frequency.exponentialRampToValueAtTime(1400,now+.24);
g.gain.setValueAtTime(.001,now);
g.gain.linearRampToValueAtTime(.013,now+.04);
g.gain.exponentialRampToValueAtTime(.001,now+.24);
o.connect(g).connect(audioCtx.destination);
o.start(now);
o.stop(now+.26)},4500);
sound.setAttribute("aria-pressed","true");
sound.setAttribute("aria-label","Wyłącz syntetyczny dźwięk natury");
$("#soundLabel").textContent="Dźwięk włączony";
}catch{await stopSound();
$("#soundLabel").textContent="Niedostępny";
}};

document.addEventListener("visibilitychange",()=>{if(audioCtx&&document.hidden)stopSound()});

