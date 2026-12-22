
"use strict";
// Fikcyjne zapisy zajęć z Damianem. Pola każdego wiersza odpowiadają kolejnym momentom historii.
// Plan, reakcja do tyg. 4, korekta, reakcja do tyg. 8, korekta, obserwacja na Review, kolejna dawka.
const course = [
 [
 ["Dwie serie po 4 wejścia na niski stopień przy poręczy.","Pod górę Ewa ma zapas siły. Przy zejściu przyspiesza i szuka podparcia.","Dwie serie po 3 zejścia z niższego stopnia. Damian pomaga utrzymać równowagę.","Ewa zwalnia przy ostatnim zejściu. Po przerwie odzyskuje pewność kroku.","Dwa krótkie podejścia po łagodnej pochyłości. Między nimi przerwa, powrót z asekuracją.","Po drugim podejściu potrzebowała postoju. Na równej drodze swobodnie rozmawiała.","Jedno dłuższe podejście zamiast dwóch krótkich. Wrócimy do oceny sił na zejściu."],
 ["Wstawanie z ławki i marsz pod górę podczas dwóch krótkich wyjść.","Po dojściu do parku starcza sił, ale brakuje czasu na podejście.","W studiu jedna seria 5 wstań z ławki. W tygodniu jedna krótka pochylnia przy okazji zakupów.","Krótka pochylnia nie męczy. Reakcji na dłuższy odcinek jeszcze nie znamy.","Jedno dłuższe zejście z przerwą przy ławce. Bez dokładania wyjść w tygodniu.","Przerwa pozwoliła dokończyć zejście bez pośpiechu.","Powtórka tego odcinka z dwoma miejscami na odpoczynek."],
 ["Krótki marsz po płaskim od wejścia do ławki.","Już na tym odcinku pojawia się nietypowe wyczerpanie.","Przerwa w próbach. Spotkanie poświęcamy rozmowie i ustaleniu potrzeby konsultacji.","Po konsultacji możliwy jest spokojny powrót. Rano Ewa ma więcej energii.","Jeden krótki poranny spacer po równym terenie, w uzgodnionych granicach.","Po powrocie Ewa potrzebowała odpoczynku.","Bez zwiększania wysiłku. Najpierw rozmowa o reakcji następnego dnia."],
 ["Marsz do pierwszej ławki i zmiana kierunku z trenerem.","Na znanej alejce krok jest równy. Niepewność zaczyna się przy rozwidleniu.","Wspólne przejście jednej drogi tam i z powrotem. Ćwiczymy nawrót przy stałym punkcie.","Na znanej trasie krok jest swobodny. W grupie Ewa przyspiesza i szybciej się męczy.","Jeden odcinek z grupą w uzgodnionym tempie, z postojem i możliwością powrotu.","Po postoju wystarczyło sił na powrót.","Jedno wspólne wyjście z siostrą. Ten sam wysiłek, wybór drogi po stronie Ewy."]
 ],
 [
 ["Dwie serie po 3 przeniesienia pustej torby między blatami.","Blisko ciała ruch jest pewny. Przy sięganiu w głąb Marek zaciska chwyt.","Ta sama wysokość, jedna lekka torba przy krawędzi. Trzy podniesienia z przerwami.","Torba rusza swobodnie. Napięcie wraca przy próbie jednoczesnego otwarcia drzwi.","Dwa przejścia z lekką torbą, z odłożeniem jej przed drzwiami i ponownym chwytem.","Po odłożeniu torby Marek mógł ponownie ją podjąć.","Po jednej próbie z dwóch wysokości. Ciężar pozostaje bez zmian."],
 ["Jedna mała torba, wyjęcie z bagażnika i krótki odcinek do wejścia.","Przy jednej cięższej torbie chwyt szybko się męczy.","Na spotkaniu ćwiczymy tylko wyjęcie małej torby z pieczywem. Jedna próba bez pośpiechu.","Przy małej torbie Marek nie musi poprawiać chwytu.","Jedno przeniesienie tego samego lekkiego zakupu. Więcej czasu poświęcamy organizacji pakowania.","Mała torba wystarczała nawet w dniu pełnym obowiązków.","Na spotkaniu jedna próba z drugim lekkim produktem, jeśli chwyt pozostanie pewny."],
 ["Jedno przeniesienie pustej torby rano w obecności Damiana.","Wieczorem dłoń traci pewność nawet przy małym obciążeniu.","Bez prób po pracy. Rozmowa o różnicy między porankiem a wieczorem i granicach dalszej pracy.","Rano chwyt był pewniejszy. Po pracy nadal potrzebna jest pomoc.","Tylko w wolny poranek jedna wspólna próba z lekką torbą.","Bez zwiększania ciężaru udało się porównać dwa poranki.","Najpierw rozmowa o chwycie. Do wyjaśnienia wątpliwości żadnego zwiększania ciężaru."],
 ["Jedno przejście po schodach bez torby, z poręczą.","Marek odruchowo szuka podparcia, szczególnie przy zmianie kierunku.","Przy stabilnej podporze dwa podniesienia małej torby jedną ręką, na poziomej podłodze.","Z podparciem utrzymuje równowagę. Trudność wraca przy drzwiach.","Jeden przebieg otwarcia drzwi i zmiany ustawienia stóp bez torby.","Z wolną ręką łatwiej było zachować równowagę.","Jedna próba przy drugich drzwiach bez torby. Na schodach pozostaje pomoc."]
 ],
 [
 ["Wtorkowy spacer do ławki przy stawie, bez mierzenia czasu.","W pośpiechu Joanna łapie oddech między zdaniami.","Jeden krótszy spacer do mostu w tempie córki. Sprawdzają, czy da się rozmawiać.","Po powrocie Joanna ma energię na resztę wieczoru.","Stały wtorek. Drugi krótki spacer tylko gdy obie mają ochotę.","Rozmowa była możliwa przez całą drogę. Zmęczenie po powrocie było niewielkie.","Jeden stały spacer tygodniowo. Przez miesiąc Joanna i córka same wybierają trasę."],
 ["Jeden spokojny spacer po ostatnim spotkaniu w pracy.","Dwa wyjścia nie doszły do skutku. Nie znamy reakcji na planowany wysiłek.","Jedno krótkie przejście alejką przy przystanku, bez pośpiechu na autobus.","Krótki marsz pozwalał rozmawiać. W deszczu trudno go powtórzyć.","Raz w tygodniu dłuższa droga na przystanek, bez dodatkowej pętli.","Joanna mogła rozmawiać i nie musiała przyspieszać.","Powrót pieszo zostaje. Dłuższy spacer w weekend omówią po projekcie."],
 ["Jedno wyjście na skwer, jeśli po pracy obie mają na nie siłę.","Spacer przesunięty na późny wieczór skraca sen. Rano Joanna jest bardziej zmęczona.","Bez dodatkowego marszu. Podczas spotkania omawiamy odpoczynek i zostawiamy wolny wieczór.","Po odpoczynku w sobotni poranek wraca chęć na wyjście.","Jeden krótki spacer po śniadaniu w sobotę, zależnie od samopoczucia obu osób.","Po sobotnim spacerze zostały siły na resztę dnia.","Pozostaje jeden sobotni spacer bez wydłużania. Wracamy do samopoczucia następnego dnia."],
 ["Jeden wspólny powrót od biblioteki w spokojnym tempie.","Do wyjścia nie doszło. Brakuje obserwacji wysiłku.","Bez dołożenia kolejnego treningu. Wspólnie szukamy terminu, który obie osoby mogą wybrać.","Przy okazji niedzielnych zakupów Joanna może iść i rozmawiać.","Dwa niedzielne wyjścia na targ w tempie pozwalającym rozmawiać.","Po powrocie Joanna miała energię na dalszą część dnia.","Niedzielny spacer pozostaje. Ewentualny samodzielny ruch to osobna decyzja Joanny."]
 ]
];
const milestones=["Ocena","Plan 1","Plan 2","Plan 3","Review","Kontynuacja"];
function training(p,s,k){
 const row=course[p][s];
 const stages=[
  ["Do ustalenia",null,null,"Dawkę wybierzemy po obserwacji."],
  ["Na początek",null,null,row[0]],
  ["Korekta po 4 tygodniach",row[0],row[1],row[2]],
  ["Korekta po 8 tygodniach",row[2],row[3],row[4]],
  ["Około 12. tygodnia",row[4],row[5],row[6]],
  ["Dalsza praca",row[4],row[5],row[6]]
 ];
 const [title,before,response,dose]=stages[k];
 return {title,before,response,dose,version:milestones[k]};
}
