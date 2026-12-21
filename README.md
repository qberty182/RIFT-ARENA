# RIFT ARENA

Ett snabbt, svenskt arena-FPS i webbläsaren – byggt med Three.js och ren HTML, CSS och JavaScript. Inga verktyg, ingen server och inga externa beroenden krävs: öppna bara `index.html` och spela.

Tre spelbara kartor – Rift Arena, Djungeltemplet och Smältkatedralen – med tre spellägen (Deathmatch, Lag-Deathmatch och Domination), fyra vapenlayouter, sex distinkta vapen, jump pads, rocket jumps, portaler, dödlig lava, tre till sju botar med navigationsnät, A*-vägval och egna spelstilar, plockföremål som återuppstår, resultattavla, matchstatistik och inställningar. All grafik genereras procedurellt direkt i webbläsaren, kostnadsfria realistiska CC0-ljudinspelningar (OpenGameArt och Kenney) driver vapen, explosioner, pickups och UI, och ett metal-soundtrack med riktiga CC0-låtar av nene (OpenGameArt) spelar i menyer och matcher.

---

## Snabbstart

1. Öppna `index.html` i en modern skrivbordswebbläsare (Chrome, Edge eller Firefox).
2. Klicka på **SPELA NU**.
3. Klicka på spelplanen om musen inte låses automatiskt – muspekaren låses och du är igång.

Spelet fungerar direkt via `file://`. Vill du hellre köra via en lokal server räcker det med att ställa dig i mappen och till exempel köra:

```
py -m http.server 8080
```

…och sedan öppna `http://localhost:8080`.

> **Krav:** skrivbordswebbläsare med WebGL och tangentbord + mus. Pointer lock används för musstyrning. Ljudet startar först när du klickar på en knapp (webbläsarens regel för autouppspelning).

---

## Kontroller

| Knapp | Funktion |
| --- | --- |
| `W` `A` `S` `D` (eller piltangenter) | Rör dig. Sidledsrörelse i luften behåller och bygger fart. |
| `Mellanslag` | Hoppa. Håll ned för att hoppa igen direkt vid landning. |
| Vänster musknapp | Skjut (håll inne för automateld / upprepade skott). |
| Höger musknapp | Håll inne för zoom/sikte med **alla vapen**. Railgun har starkast förstoring (2,6×); maskingevär 1,6×, hagelbössa 1,4×, raketgevär 1,5×, plasmagevär 1,7× och blixtgevär 1,6×. |
| `1`–`6` | Byt till vapen 1–6. |
| `Q` | Byt tillbaka till föregående vapen. |
| Mushjul / mittenknapp | Bläddra mellan vapen du äger. |
| `Tab` (håll inne) | Resultattavla. |
| `Esc` | Pausa (låser även upp musen). |
| `F3` | Grafisk diagnostik: draw calls, trianglar, GPU-resurser och senaste batchning (fungerar även i menyn och i paus). |

Pausmenyn nås också automatiskt om muslåset försvinner eller fliken tappar fokus. Därifrån kan du fortsätta, ändra inställningar, starta om matchen eller gå till huvudmenyn.

---

## Vapen

| # | Vapen | Typ | Skada | Ammunition | Anteckningar |
| --- | --- | --- | --- | --- | --- |
| 1 | **Maskingevär** | Hitscan | 8 / skott | ∞ | Utgångsvapen i Klassisk layout. |
| 2 | **Hagelbössa** | Hitscan | 7 × 11 hagel | Hagel (max 50) | Förödande på nära håll. |
| 3 | **Raketgevär** | Projektil | 100 direkt (+45 splash vid fullträff) + 90 i splash | Raketer (max 30) | Rakt nedåt = rocket jump. Gör 45 % självskada. |
| 4 | **Railgun** | Hitscan | 86 | Slugs (max 30) | Genomborrar upp till 4 mål. Höger mus ger sikte. |
| 5 | **Plasmagevär** | Projektil | 14 / boltd | Celler (max 180) | Snabb eldtakt, högt tryck. |
| 6 | **Blixtgevär** | Ljusbåge | 9 per tick | Celler (max 180) | Dödligt inom 17,5 m, delar ammunition med plasmageväret. |

Vapenplock ger både vapnet och ammunition (hagelbössa 8, raketgevär 4, railgun 4, plasmagevär 30, blixtgevär 30). När du dör börjar du om med startvapnet för vald vapenlayout (maskingeväret i Klassisk), 100 hälsa och 0 rustning.

---

## Kartorna och plockföremål

Välj karta under **KARTA** i huvudmenyn eller i inställningarna. Kartan kan bara bytas i huvudmenyn – valet sparas i `localStorage` och byter arena direkt. Nya profiler börjar i Smältkatedralen; en redan sparad karta behålls tills du byter.

### Rift Arena

Arenan är 56 × 56 meter med en öppen mitt, en upphöjd mittplattform, korgar och rampförsedda gångbanor på 4,4 meters höjd. Fyra jump pads skjuter dig upp till gångbanorna där de tyngre vapnen och ammunitionen finns:

- **Norr / Söder** → Railgun, hagelbössa, raketer, celler, sköld och Mega Health.
- **Öster / Väster** → Plasmagevär, blixtgevär, ammunition och tunga rustningar.

### Djungeltemplet

En övervuxen tempelruin djupt inne i djungeln. I mitten står en trappstegsformad tempelpyramid med fem nivåer och en glödande helgedom på toppen. Längs norra och södra väggen löper två terrasser på 4,4 meters höjd, och i öster och väster finns två tempelbroar på samma höjd. Fyra runplattor (jump pads) slungar dig upp på terrasserna och broarna, och två stentrappor ger en gångväg upp:

- **Tempeltoppen** → Mega Health.
- **Terrasser (norr / söder)** → Raketgevär, railgun, ammunition och medkit.
- **Tempelbroar (öst / väst)** → Plasmagevär, blixtgevär, slugs och celler.
- **Marknivå** → Hagelbössor, raketer, celler, sköldar, tunga rustningar och medkit bland ruiner, totempålar och djungelväxter.

### Smältkatedralen

En brinnande gotisk katedral över fyra lavafält. Ett upphöjt mittkors på 2,5 meter (med mittplattform och fyra broarmar) svävar över bassängen; runt den löper ett ambulatorium på marknivå, och längs norra och södra väggen två arkadbalkonger (läktare) på 4,8 meter. Taket är öppet mot en röd askhimmel med gotiska spiror, och en jättelik kopparkittel över den nordvästra lavan häller en glödande ström ned i bassängen. Kartans ritning finns som [översiktskarta](maps/smaltkatedralen-karta.png); fler bilder finns i [spelbilden](maps/smaltkatedralen-spelbild.png) och [vyn från södra bron](maps/smaltkatedralen-sydbron.png).

![Översikt över Smältkatedralen](maps/smaltkatedralen-oversikt.png)

![Vy från södra bron mot norra koret](maps/smaltkatedralen-sydbron.png)

- **Mittkorset (2,5 m)** → Mega Health på mittplattformen under det svävande blå rift-sigillet. Fyra bålpannor i hörnen och gotiska balustrader längs broarna.
- **Norra läktaren** → Plasmagevär, celler och utsikt över norra rosettfönstret och koret. Nås med jump pad från norra ambulatoriet eller via trapporna vid läktarens ändar.
- **Södra läktaren** → Tung rustning, slugs och medkit, med orgeln och det violetta rosettfönstret bakom. Nås med jump pad från södra ambulatoriet eller via trapporna.
- **Västra stortrappan** → röd matta med guldkanter upp till mittkorsets västra arm. Raketgeväret står norr om trappan; blixtgeväret står i sydvästra hörnet.
- **Östra spiraltrappan** → bronsornamenterad trappa upp till mittkorsets östra arm. Railgun står norr om trappan; järnrör, smältugn och strålkastare pryder östra väggen.
- **Marknivå** → Två hagelbössor (norra och södra ambulatoriet), sköldar, medkit, ammunition, bänkar, helgonstatyer, ljusstakar och en gotisk port i väster.
- **Fyra jump pads** → Två i norr och två i söder skjuter dig upp på läktarnas landningssigill (1,15 s lång båge över balustraden).
- **Två portaler** → Den virvlande portalen i nordvästra hörnet (vid raketgeväret) slungar dig till sydöstra hörnet (vid Mega Health-kapellet) och tillbaka. Portalen har 1,4 s cooldown och botarna använder den inte avsiktligt – men en explosion kan knuffa in dem.

> **Akta lavan!** Faller du eller slås ner i bassängen dör du direkt när kroppen sjunker under kanten – dödsorsaken visas som **SMÄLTAN / LAVA** och kostar ett frag. Samma gäller botarna. Balustraderna skyddar normalt, men rocket jumps och tunga explosioner kan ta dig över dem. Det finns ingen fallskada på de vanliga golven.

### Kartöversikt

[![Kartritning över Smältkatedralen](maps/smaltkatedralen-karta.png)](maps/smaltkatedralen-karta.png)

Ritningen ([PNG](maps/smaltkatedralen-karta.png), [SVG](maps/smaltkatedralen-karta.svg)) visar hela layouten i plan: mittkorset, de fyra lavafälten, läktarna, trapporna, alla jump pads, portaler, vapenaltare och plockföremål. Den är ritad i samma tekniska stil som referensens arena-design schematic och speglar exakt samma koordinater som den spelbara kartan.

### Föremål

| Föremål | Effekt | Återuppstår efter |
| --- | --- | --- |
| Medkit | +25 hälsa (tas inte vid 100+) | 20 s |
| Mega Health | +100 hälsa upp till 200 (överskottet tickar sakta ned) | 32 s |
| Sköld | +50 rustning (max 150) | 22 s |
| Tung rustning | +100 rustning (max 150) | 30 s |
| Ammunition | Fyller på hagel, raketer, slugs eller celler | 16–18 s |
| Vapen | Ger vapnet + ammunition | 16–20 s |

Rustning absorberar 65 % av inkommande skada. Inga fallskador finns på vanliga golv; lavan i Smältkatedralen däremot dödar direkt. Efter återuppståndelse har du 1,6 sekunders skyddat läge (botarna 1,0 sekund) – skölden syns som ett blått skimmer och du kan inte skadas av fiender, men rocket jumps skadar dig själv som vanligt.

### Rocket jumps

Hoppa, sikta rakt ned (eller snett nedåt) med raketgeväret och skjut. Explosionen slungar dig uppåt och kostar lite hälsa. Med rätt tajming når du upp till gångbanorna även utan jump pad.

---

## Matchen

- **Läge:** Deathmatch, Lag-Deathmatch eller Domination – se [Spellägen](#spellägen).
- **Längd:** 10 minuter eller tills målgränsen nås (frag-gräns i Deathmatch/Lag-Deathmatch, poänggräns i Domination; standard 20 frags / 200 poäng).
- **Start:** 3 sekunders nedräkning, sedan ”STRID!”.
- **Återuppståndelse:** du 2,2 s efter död, botarna 2,0–2,6 s.
- **Svårighetsgrader:** Lätt, Normal, Svår, Mardröm – styr botarnas reaktionstid, träffsäkerhet, rörelse, vapenval, synfält, hörsel och minne.
- **Liv:** Under 30 hälsa hörs hjärtslag och skärmkanten pulserar rött; under 15 hälsa går pulsen snabbare. Hälsobaren pulserar redan under 30.
- **Kill streaks & announcer:** Döda fiender i rad utan att dö. Vid 3, 5, 7, 10 och 15 i rad ljuder announcern med sin demoniska röst och skärmen visar **KILLING SPREE**, **RAMPAGE**, **UNSTOPPABLE**, **GODLIKE** respektive **LEGENDARY**. Snabba dödsserier (två eller fler död inom 3,2 s) ger **DOUBLE KILL**, **TRIPLE KILL**, **MULTI KILL** och **MEGA KILL**, och allra första dödsfallet utropas som **FÖRSTA BLOD / First blood**. Allt visas även som text mitt på skärmen.
- **Dödssplatter:** En bot som dör sprängs i blod, sönderslagna rustningsdelar och lemmar. Bloddroppar sprutar i skottets riktning, kroppsdelarna tumlar, faller och studsar mot golvet, och blodiga splatter stannar kvar på golv och väggar i upp till 18 sekunder. Vanliga frags ger ren splatter; gyllene burst, kraftigare skärmblixt och extra skak är reserverade för streak- och multi-kill-utrop. Din egen död behåller den lätta ljusburst som passar förstapersonkameran.
- **Botar:** Vex, Rook, Nyx, Havoc, Kilo, Mako och Zed. De har egna färger, roller och spelstilar (se tabellen nedan), plockar vapen, använder jump pads, söker mål och tävlar om samma föremål som du. De uppfattar bara det som finns inom deras synfält med fri sikt – plus skott och fotsteg de hör, och den som just skadade dem. De minns var de senast uppfattade dig en kort stund och reagerar först efter en kort fördröjning. Att flankera, bryta siktlinjen eller stå stilla bakom skydd fungerar alltså.
- **Slut:** När målgränsen eller tiden nås visas resultatskärmen med placering, frags, dödsfall, K/D och speltid – plus matchstatistik med träffsäkerhet, total skada, bästa streak och antal skott. I laglägena visas även lagens poäng och varje spelares lag. Därifrån kan du spela igen eller gå till huvudmenyn.

### Spellägen

Välj spelläge under **SPELLÄGE** i huvudmenyn. Valet sparas i `localStorage` och kan bara ändras i huvudmenyn.

| Läge | Vad det innebär |
| --- | --- |
| **Deathmatch** | Free-for-all, du mot botarna. Först till frag-gränsen (15/20/30) eller högst antal frags när 10 minuter gått. |
| **Lag-Deathmatch** | Blått lag (du + allierade botar) mot rött lag. Lagens frags räknas ihop, ingen friendly fire, och först till målet vinner. Med 5 botar blir det 3 mot 3; med 7 botar 4 mot 4. Med jämnt antal botar får ditt lag en extra spelare (4 botar → 3 mot 2, 6 botar → 4 mot 3). |
| **Domination** | Tre zoner per karta (A/B/C). Stå i en zon för att ta den (3,1 s). Ägda zoner ger 1 poäng per sekund så länge inget fiendelag finns i zonen – en fiende som står ensam i zonen börjar ta över den och stoppar poängen direkt. Upptagningsprogress är lagbunden: byter motståndaren till sig zonen börjar den om från 0. Först till poänggränsen (150/200/300) eller högst poäng efter 10 minuter vinner; lika poäng vid tidens slut är oavgjort. |

I laglägena är du och dina allierade botar blå, fienderna röda. Lagställningen och (i Domination) zonchipsen med upptagningsprogress visas högst upp i HUD:en; resultattavlan visar lagtillhörighet. I Domination syns zonerna även i världen som lysande ringar med bokstäver och namn.

Zonernas placering:

- **Rift Arena:** A Mitten (mittplattformen), B Väster (västra planen), C Öster (östra planen).
- **Djungeltemplet:** A Tempeltoppen (pyramidens topp), B Ruin väst, C Ruin öst.
- **Smältkatedralen:** A Mittkorset (mittplattformen), B Västerkapellet (sydvästra planen), C Österkapellet (sydöstra planen).

### Vapenlayouter

Välj **VAPENLAYOUT** i huvudmenyn. Layouten avgör vilka vapen och ammunitionstyper som finns på kartan, vad alla börjar med och (för arkadlägena) oändlig ammunition/skada. Den kan bara ändras i huvudmenyn.

| Layout | Vapen på kartan | Alla börjar med | Anteckningar |
| --- | --- | --- | --- |
| **Klassisk** | Alla sex | Maskingevär | Som tidigare; hela plockuppsättningen finns. |
| **Raketarena** | Raketgevär | Raketgevär, 30 raketer | Raketerna tar aldrig slut. Rocket jumps för hela slanten. |
| **Instagib** | Railgun | Railgun, 30 slugs | Slugs tar aldrig slut; railgun gör 10× skada (860) så ett skott dödar. |
| **Energi** | Railgun, plasmagevär, blixtgevär | Plasmagevär, 60 celler | Inga kulvapen; hagel, raketer och deras ammunition är bortplockade. |

Hälsa och rustning finns kvar i alla layouter. Har du slut på ammunition byter spelet automatiskt till ett annat vapen du äger (i Klassisk: maskingeväret).

### Gladiatorerna

| Bot | Roll | Spelstil |
| --- | --- | --- |
| **Vex** | RUSHER | Aggressiv rusher – raketgevär och hagelbössa på nära håll. |
| **Rook** | TANK | Samlare – prioriterar rustning och Mega Health framför allt annat. |
| **Nyx** | PRICKSKYTT | Prickskytt – håller långa siktlinjer med railgun och väntar på rätt skott. |
| **Havoc** | FLANKARE | Flankare – snabb och närgången med hagelbössa och blixtgevär. |
| **Kilo** | DUELLANT | Duellant – metodisk plasmastrateg som dansar på medeldistans. |
| **Mako** | BAKHÅLL | Bakhåll – lurar i skuggorna och slår till med blixtgevär eller railgun. |
| **Zed** | HOPPARE | Hoppare – oförutsägbar och rastlös, hoppar konstant och byter vapen ofta. |

Rollerna visas i resultattavlan. Varje profil har egna vikter för aggressivitet, träffsäkerhet, reaktionstid, strafe, hopp, föredraget avstånd, försiktighet, plocklust och vapenpreferenser; svårighetsgraden skalar dem tillsammans.

---

## Inställningar

Inställningarna sparas automatiskt i webbläsarens `localStorage` under nyckeln `rift-arena-settings-v1`.

- **Mus­känslighet** (0,30–2,50)
- **Synfält** (85°–120°, standard 100°)
- **Volym** (0–100 %, totalvolym: effekter, explosioner, omgivning och musik)
- **Metalmusik** (0–100 %, musikens egen nivå ovanpå totalvolymen; 0 % stänger av soundtracket)
- **Musikval:** Automatiskt (meny → Fight for Better Future, Rift Arena → Boss Battle #9, Djungeltemplet → Boss Battle #2, Smältkatedralen → Boss Battle #8 Metal) eller en fast låt: Fight for Better Future, Boss Battle #9 [Metal], Boss Battle #2 [Symphonic Metal], Boss Battle #7 (Metal) eller Boss Battle #8 Metal. Valet sparas och kan ändras när som helst, även i pausmenyn.
- **Grafik:** Hög (PCF-mjuka skuggor som uppdateras varannan bild, skarpare bild, pixel ratio upp till 2) eller Prestanda (inga skuggor, pixel ratio 1)
- **FPS-räknare:** På/Av
- **Karta:** Rift Arena, Djungeltemplet eller Smältkatedralen (kan bara ändras i huvudmenyn).
- **Spelläge, vapenlayout, antal botar, målgräns och svårighetsgrad** väljs i huvudmenyn.

---

## Teknisk översikt

Allt ligger i den här mappen och körs utan byggsteg eller nätverk:

```
index.html            DOM: HUD, menyer, paus, resultat, modaler
css/style.css         All styling och animationer
fonts/                Rajdhani (500/600/700) och Share Tech Mono (woff2)
vendor/three.min.js   Three.js r159 (UMD)
js/config.js          Fysik, vapen, ammunition, föremål, botprofiler, spellägen, vapenlayouter, zoner, inställningar
js/sfx-data.js        Inbäddade CC0-ljudinspelningar (base64-Ogg) från OpenGameArt och Kenney
js/music-data.js      Fem CC0-metal-låtar av nene (base64-Ogg) + loop-punkter/credits: meny, Rift Arena, Djungeltemplet + två valfria stridslåtar
js/music.js           Musikspelare: loopar (intro + loop-sektion), korsfadar mellan spår och följer musikvolymen
js/announcer-data.js  Inbäddade demoniska announcer-röster (base64-Ogg) för kill streaks och multi-kills
js/announcer.js       Announcer-motor: avkodar och spelar de demoniska utropen via audio.master (en åt gången)
js/audio.js           Web Audio-motor: ljudprover med rumsreverb, syntetisk reserv, musikaliska sting och musikkanal
js/gfx.js             Grafikruntime: WebGLRenderer, kvalitetspresets, skuggschema, statistik och F3-overlay
js/batch.js           Batchning av statisk arenageometri och rigida modeller, med resursstädning
js/effects.js         Pooler för partiklar, tracers, flashes, decals, hylsor och blodsplatter (RA.Effects)
sounds/               Originalen (44 .ogg-filer), sounds/music/*.ogg (fem låtar), sounds/announcer/*.ogg (tio demoniska röster) + CREDITS.md
js/visuals.js         Procedurella texturer, vapenmodeller, botmodeller, plockföremål
js/world.js           Arenans geometri, kollisioner, fysik, jump pads, plock, fågel-/himladekor
js/jungle.js          Djungeltemplet: texturer, tempel, terrasser, broar, vegetation, ljus, jump pads, plock, spawn och navigationsnät
js/cathedral.js       Smältkatedralen: gotiska valv, rosettfönster, lavashader, kittel, läktare, trappor, portaler, ljus, plock, spawn och navigationsnät
js/nav.js             Gemensam navigationsbyggare och A*-vägval för botarna (alla tre kartorna)
js/entities.js        Botarnas AI, rörelse, vapenval, skott och namnskyltar
js/ui.js              HUD-uppdatering, meny­händelser, resultattavla, feeds och modaler
js/game.js            Spelloop, spelarfysik, strid, projektiler, matchflöde, kamera
js/main.js            Uppstart: väntar in typsnitt, skapar spelet och startar renderloopen
maps/                 Kartritning (SVG + PNG), översiktsbilder och spelbild från Smältkatedralen
```

- **Grafik:** Three.js med ACES-tonemappning, sRGB, PCF-mjuka skuggor (hög kvalitet), dimma, partikel- och ljuseffekter. Samtliga texturer, modeller, himmel, planet, holo-ringar och skyltar ritas procedurellt med Canvas och geometri.
- **Ljud:** Vapen, explosioner, träffar, fotsteg, pickups, fram- och återuppståndelse samt UI använder 44 gratis CC0-ljud från OpenGameArt och Kenney: riktiga gevärsskott (The Free Firearm Sound Library), kanonskott och explosioner (Battle at Sea m.fl.), metalliska fotsteg, omladdnings- och mekanikljud, metallträffar, elgnistor samt mänskliga stön och skrik. De tre energivapnen behåller en sci-fi-karaktär genom extra Kenney-lager ovanpå inspelningarna: plasmageväret blandar riktig zap med laserSmall, railgunen lägger laserLarge över gevärsskottet och blixtgeväret blandar gnistor med digitala zap- och forceField-ljud. Övriga vapen och världsljud är renodlat realistiska inspelningar; flera av dem lagras och blandas lager på lager (t.ex. raket=kannon+raketmotor+start, explosion=kanonträff+mekanisk explosion+fjärrskräll). Proven ligger både som filer i `sounds/` och inbäddade i `js/sfx-data.js`, så de fungerar via `file://` utan nätverk. Web Audio spelar upp dem med RMS-normalisering, peak-tak, panorering, distansdämpning, tonhöjdsvariation och en lätt procedurisk rumsreverb för världsljud; om ett prov inte kan avkodas finns den tidigare syntesen kvar som reserv, och hjärtslag, nedräkning och musikaliska sting är fortfarande syntetiserade. Licenser och källor finns i `sounds/CREDITS.md` (CC0 1.0, ingen attribuering krävs).
- **Metalmusik:** Fem riktiga, CC0-licensierade instrumentala metal-låtar av **nene** (OpenGameArt) – **"Fight for Better Future"** (Rock/Metal, meny), **"Boss Battle #9 [Metal]"** (Rift Arena), **"Boss Battle #2 [Symphonic Metal]"** (Djungeltemplet), **"Boss Battle #7 (Metal)"** och **"Boss Battle #8 Metal"** (valfri stridslåt; används automatiskt i Smältkatedralen). De är inbäddade som base64-Ogg i `js/music-data.js`; originalen och de färdiga Ogg-filerna finns även i `sounds/music/`, så allt fungerar via `file://` utan nätverk. `js/music.js` spelar dem i loop via Web Audio (för Rift, Djungeln och Boss Battle #8 spelas en intro en gång och sedan loop-sektionen, med loop-punkter i `RA.MUSIC_META`), korsfadar mellan spår när du byter mellan meny och match, duckar musiken i paus och följer reglaget **METALMUSIK** (0 % stänger av). **MUSIKVAL** i inställningarna väljer automatiskt efter karta/meny eller en fast låt ur listan; valet sparas i `localStorage`. Musiken startar vid första interaktionen i menyn (knapptryck eller hovring), av webbläsarens autouppspelningsregel. Låtarna är nivåjusterade (RMS −15 dBFS), loopade med en kort crossfade och omkodade till Ogg Vorbis; källor, licenser och ändringar står i `sounds/CREDITS.md`. CC0 kräver ingen attribuering, men nene crediteras gärna.
- **Kill streaks & announcer:** `RA.STREAKS`, `RA.MULTIKILLS` och `RA.MULTIKILL_WINDOW` i `js/config.js`; spellogiken sitter i `handleKill`/`updateMatch` i `js/game.js`. Röster i `js/announcer-data.js` (tio rader, lokalt syntetiserade med Windows SAPI och sedan DSP-bearbetade till en demonisk röst: dubblerad nedpitchad stämma, oktav under, tanh-mättnad, 41 Hz morr, formant-EQ, mörk hall och sub-bas) spelas av `js/announcer.js` via `audio.sayAnnouncer(...)`; den visuella annonsen och skärmblixten hanteras av `js/ui.js`.
- **Dödssplatter:** `Gore` i `js/effects.js` äger `BloodParticles` (760 normalblandade, mörkröda droppar med trasiga kanter och våt glans), `BloodDecals` (96 splatter på golv/väggar, tre procedurella texturer, 18 s livstid) och `GoreChunks` (56 återbrukbara kroppsdelar: 1 torso, 1 huvud, 4 lemmar och 8 kött-/rustningsbitar per död). `_deathBurst` i `js/game.js` skickar iväg 14 delar per botdöd i riktningen från skytten, med kraft beroende på vapen (raket mest, hagel/rail näst mest); delarna faller, studsar och blöder. `_splatSurfaces` placerar blodpölar och droppstråk via raycasts mot golv och väggar. Spelarens död behåller den gamla ljusbursten eftersom dödkameran sitter inuti kroppen.
- **Mer effekter:** tomhylsor (egen `Shells`-pool i `js/effects.js`) som tumlar, faller och studsar från maskingevär/hagelbössa; mynningsrök; dammpuffar och ljusblomma vid hopp/landning; blå gnistor vid rustningsträffar; gyllene streak-burst + skärmskak + skärmblixt (vanliga frags ger ren splatter; streak- och multi-kill-utrop får den gyllene effekten); hastighetslinjer och FOV-kick vid rocket jumps/jump pads/hög fart; lättare zoom-overlay med vapenspecifik optik för alla vapen utom railgunens fulla sikte. Allt ritas med befintliga partikel-/flash-/tracer-pooler plus nya DOM-lager (`#kill-flash`, `#speed-lines`) i `css/style.css`.
- **Vapenzoom:** varje vapen har `zoomFov` i `RA.WEAPONS` (mg 62, shotgun 72, rocket 68, rail 38, plasma 58, lightning 64); håll in höger musknapp för att zooma, musens känslighet skalas med samma förhållande och vapenmodellen döljs under siktet. `RA.WEAPONS.rail.zoomFov` (38) ger 2,6× vid standard-FOV 100.
- **Fysik:** Egen rörelsekod med stegupptagning (0,56 m), mjuk kameraövergång vid trappsteg, kollisioner mot axis-aligned boxar, luftkontroll, rocket-jump-impulser och jump pads med bana. Ingen fallskada.
- **Botarna:** Varje bot har en egen personlighet (roll, vapenpreferenser och beteendevikter i `js/config.js`). De uppfattar bara mål inom synfältet med fri sikt, hör skott och fotsteg från rörliga mål inom halva hörselradien, minns senast uppfattade position en kort stund och får en reaktionsfördröjning vid varje nytt mål. De väger samman avstånd, vapenmatchning och målval, följer A*-vägar över kartans navigationsnät (325 noder i Rift Arena, 276 i Djungeltemplet och 353 i Smältkatedralen – mark, mittkors, broar, trappor, läktare och jump pads), duckar i strid, bryter av för att hämta hälsa, förutser målrörelse och använder sina vapens olika egenskaper. De ser och jagar inte genom väggar.
- **Spellägen & zoner:** `RA.MODES`, `RA.TEAMS` och `RA.ZONES` i `js/config.js`; lagtilldelning, lagfilter i strid, poäng och slutvillkor i `js/game.js`; Dominationzoner (ringar, skyltar, upptagning, kontest och poäng) byggs och uppdateras i `js/game.js`, medan botarnas zonmål väljs i `js/entities.js` (`_chooseZone`, `_inZone`). I Domination prioriterar botarna objektivet: de väljer zon efter läget (ta, behåll, försvara), gör bara kortare avstickare till rustning/vapen och fortsätter mot zonen även under skottväxling.
- **Vapenlayouter:** `RA.LAYOUTS` i `js/config.js`; startvapen/ammunition, oändlig ammunition, skademultiplikatorer och filtrering av kartans plock i `js/game.js` och `js/world.js`.
- **Grafikmotor och prestanda:** `js/gfx.js` äger `WebGLRenderer`, kvalitetspresets (`RA.Gfx.QUALITY`), pixel ratio, skuggschemat och F3-diagnostiken. `js/batch.js` bakar orörliga arenamesh i två steg: först per material, skuggflagga och 16 m-ruta (20 m i den stora katedralsalen), därefter slås enskilda rutor ihop per material utan ruta (`RA.Batch.batchStatic`). Varje rigid modell slås ihop per animerad grupp (`RA.Batch.batchRigid`): botarnas bäcken, ben, bål, huvud och vapenfäste behåller sina grupper, men varje del blir en draw call per material. Dynamiska meshes (plock, pads, skyltar, ringar, flammor, dimma, himmel/planet) listas i `Arena._bakeGraphics` keep-lista; djungelns växter är en `InstancedMesh` och lämnas automatiskt orörda; katedralens lava, glödströmmar, sigill, kedjor och rök är shader- eller sprite-baserade och lämnas utanför bake. Rekvisitans material cachas i `js/visuals.js` (`std`), medan botarnas rustning får egna kopior (`stdUnique`) eftersom den blinkar vid träff. Hög kvalitet ritar skuggan varannan bild; i menyn uppdateras den bara när skuggan invalideras. Kartbyte frigör arenans texturer, material, instansbuffertar och skuggkartan; när botlistan krymper frigörs borttagna botars kroppar och namnskyltar. Mätt med fullt skugg- och huvudpass från fasta kameror: Rift Arena 741→314 (översikt) och 778→320 (marknivå); Djungeltemplet 1 176→540 respektive 1 127→520 draw calls; Smältkatedralen 4 659→662 mesh och ca 2,0 M→200 000 trianglar, 304 batchar och cirka 560–645 draw calls i full scen (varav 111 sprites). Scenen har 1 351→704 respektive 1 615→823 mesh för de äldre kartorna. Tryck F3 för liveräkning; `RIFT.gfx.snapshot()` och `RIFT.arena.batchStats` finns i konsolen.

- **Smältkatedralen – teknik:** `js/cathedral.js` bygger hela salen procedurellt: 62 × 62 m golvring kring en 35 × 35 m lavabassäng, mittkors och broar på 2,5 m, läktare på 4,8 m, 72 trappstegsnoder, 4 jump pads, 2 portaler, 32 plock och 40 giltiga spawnpunkter. Lavan är en animerad GLSL-shader med rinnande skorpa och glödsprickor; glödströmmarna från kitteln och östflödet är egna shaders, medan rök, aska, kolbäddar, facklor och strålkastare ger ljus- och partikelrörelse. `arena.hazardAt(x,y,z)` dödar den som sjunker under bassängkanten (dödsorsak `lava`/”Smältan”), och `arena.teleporters` används av `Game._checkTeleporters`; botarnas A*-nät hoppar medvetet över portalerna, men de kan slås in i en och teleporteras. Kartans kollisionsboxar, navigationsnät och plockpositioner genereras från samma layoutobjekt (`RA.CathedralMap.layout`), vilket också ligger till grund för ritningen i `maps/`.
- **Felsökning:** Spelet exponerar `window.RIFT` i konsolen (t.ex. `RIFT.state`, `RIFT.player`, `RIFT.bots`).

---

## Felsökning

- **”Kunde inte starta 3D-motorn”** – kontrollera att webbläsaren har WebGL och hårdvaruacceleration påslagen, eller prova en annan webbläsare.
- **Musen rör sig inte i spelet** – klicka på spelplanen så att muspekaren låses. I vissa webbläsare kan du behöva vänta en kort stund efter att du tryckt `Esc` innan muslåset tillåts igen.
- **Inget ljud** – ljudet aktiveras vid första knapptryckningen i menyn; kontrollera även reglagen **VOLYM** och **METALMUSIK** i inställningarna och flikens ljud.
- **Låg bildfrekvens** – byt grafik till **Prestanda** i inställningarna och stäng av FPS-räknaren om du vill ha en renare bild. Tryck **F3** för att se vad som kostar: draw calls, trianglar och GPU-resurser.

Lycka till i arenan!
