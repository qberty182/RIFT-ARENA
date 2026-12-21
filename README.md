# RIFT ARENA

Ett snabbt, svenskt arena-dödsmatchskott i webbläsaren – byggt med Three.js och ren HTML, CSS och JavaScript. Inga verktyg, ingen server och inga externa beroenden krävs: öppna bara `index.html` och spela.

Två spelbara kartor – Rift Arena och Djungeltemplet – med sex distinkta vapen, jump pads, rocket jumps, fem till sju botar med navigationsnät och A*-vägval, plockföremål som återuppstår, resultattavla och inställningar. All grafik genereras procedurellt direkt i webbläsaren och kostnadsfria, realistiska CC0-ljudinspelningar (OpenGameArt och Kenney) driver vapen, explosioner, pickups och UI.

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
| Höger musknapp | Sikte med Railgun (zoom, 2,6×). |
| `1`–`6` | Byt till vapen 1–6. |
| `Q` | Byt tillbaka till föregående vapen. |
| Mushjul / mittenknapp | Bläddra mellan vapen du äger. |
| `Tab` (håll inne) | Resultattavla. |
| `Esc` | Pausa (låser även upp musen). |

Pausmenyn nås också automatiskt om muslåset försvinner eller fliken tappar fokus. Därifrån kan du fortsätta, ändra inställningar, starta om matchen eller gå till huvudmenyn.

---

## Vapen

| # | Vapen | Typ | Skada | Ammunition | Anteckningar |
| --- | --- | --- | --- | --- | --- |
| 1 | **Maskingevär** | Hitscan | 8 / skott | ∞ | Utgångsvapen, alltid tillgängligt. |
| 2 | **Hagelbössa** | Hitscan | 7 × 11 hagel | Hagel (max 50) | Förödande på nära håll. |
| 3 | **Raketgevär** | Projektil | 100 direkt (+45 splash vid fullträff) + 90 i splash | Raketer (max 30) | Rakt nedåt = rocket jump. Gör 45 % självskada. |
| 4 | **Railgun** | Hitscan | 86 | Slugs (max 30) | Genomborrar upp till 4 mål. Höger mus ger sikte. |
| 5 | **Plasmagevär** | Projektil | 14 / boltd | Celler (max 180) | Snabb eldtakt, högt tryck. |
| 6 | **Blixtgevär** | Ljusbåge | 9 per tick | Celler (max 180) | Dödligt inom 17,5 m, delar ammunition med plasmageväret. |

Vapenplock ger både vapnet och ammunition (hagelbössa 8, raketgevär 4, railgun 4, plasmagevär 30, blixtgevär 30). När du dör börjar du om med enbart maskingeväret, 100 hälsa och 0 rustning.

---

## Kartorna och plockföremål

Välj karta under **KARTA** i huvudmenyn eller i inställningarna. Kartan kan bara bytas i huvudmenyn – valet sparas i `localStorage` och byter arena direkt.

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

### Föremål

| Föremål | Effekt | Återuppstår efter |
| --- | --- | --- |
| Medkit | +25 hälsa (tas inte vid 100+) | 20 s |
| Mega Health | +100 hälsa upp till 200 (överskottet tickar sakta ned) | 32 s |
| Sköld | +50 rustning (max 150) | 22 s |
| Tung rustning | +100 rustning (max 150) | 30 s |
| Ammunition | Fyller på hagel, raketer, slugs eller celler | 16–18 s |
| Vapen | Ger vapnet + ammunition | 16–20 s |

Rustning absorberar 65 % av inkommande skada. Inga fallskador finns. Efter återuppståndelse har du 1,6 sekunders skyddat läge (botarna 1,0 sekund) – skölden syns som ett blått skimmer och du kan inte skadas av fiender, men rocket jumps skadar dig själv som vanligt.

### Rocket jumps

Hoppa, sikta rakt ned (eller snett nedåt) med raketgeväret och skjut. Explosionen slungar dig uppåt och kostar lite hälsa. Med rätt tajming når du upp till gångbanorna även utan jump pad.

---

## Matchen

- **Läge:** Deathmatch, free-for-all – du mot 5 botar (valfritt 3–7).
- **Längd:** 10 minuter eller tills någon når frag-gränsen (standard 20 frags, valfritt 15/20/30).
- **Start:** 3 sekunders nedräkning, sedan ”STRID!”.
- **Återuppståndelse:** du 2,2 s efter död, botarna 2,0–2,6 s.
- **Svårighetsgrader:** Lätt, Normal, Svår, Mardröm – styr botarnas reaktionstid, träffsäkerhet, rörelse och vapenval.
- **Liv:** Under 30 hälsa hörs hjärtslag och skärmkanten pulserar rött; under 15 hälsa går pulsen snabbare. Hälsobaren pulserar redan under 30.
- **Botar:** Vex, Rook, Nyx, Havoc, Kilo, Mako och Zed. De har egna färger, personligheter och spelstilar, plockar vapen, använder jump pads, söker mål och tävlar om samma föremål som du.
- **Slut:** När frag-gränsen eller tiden nås visas resultatskärmen med placering, frags, dödsfall, K/D och speltid. Därifrån kan du spela igen eller gå till huvudmenyn.

---

## Inställningar

Inställningarna sparas automatiskt i webbläsarens `localStorage` under nyckeln `rift-arena-settings-v1`.

- **Mus­känslighet** (0,30–2,50)
- **Synfält** (85°–120°, standard 100°)
- **Volym** (0–100 %)
- **Grafik:** Hög (skuggor, skarpare bild, pixel ratio upp till 2) eller Prestanda (inga skuggor, pixel ratio 1)
- **FPS-räknare:** På/Av
- **Karta:** Rift Arena eller Djungeltemplet (kan bara ändras i huvudmenyn).
- **Antal botar, frag-gräns och svårighetsgrad** väljs i huvudmenyn.

---

## Teknisk översikt

Allt ligger i den här mappen och körs utan byggsteg eller nätverk:

```
index.html            DOM: HUD, menyer, paus, resultat, modaler
css/style.css         All styling och animationer
fonts/                Rajdhani (500/600/700) och Share Tech Mono (woff2)
vendor/three.min.js   Three.js r159 (UMD)
js/config.js          Fysik, vapen, ammunition, föremål, botprofiler, inställningar
js/sfx-data.js        Inbäddade CC0-ljudinspelningar (base64-Ogg) från OpenGameArt och Kenney
js/audio.js           Web Audio-motor: ljudprover med rumsreverb, syntetisk reserv och musikaliska sting
sounds/               Originalen (44 .ogg-filer) + CREDITS.md med CC0-licenserna
js/visuals.js         Procedurella texturer, vapenmodeller, botmodeller, plockföremål
js/world.js           Arenans geometri, kollisioner, fysik, jump pads, plock, fågel-/himladekor
js/jungle.js          Djungeltemplet: texturer, tempel, terrasser, broar, vegetation, ljus, jump pads, plock, spawn och navigationsnät
js/nav.js             Gemensam navigationsbyggare och A*-vägval för botarna (båda kartorna)
js/entities.js        Botarnas AI, rörelse, vapenval, skott och namnskyltar
js/ui.js              HUD-uppdatering, meny­händelser, resultattavla, feeds och modaler
js/game.js            Spelloop, spelarfysik, strid, projektiler, partiklar, matchflöde, kamera
js/main.js            Uppstart: väntar in typsnitt, skapar spelet och startar renderloopen
```

- **Grafik:** Three.js med ACES-tonemappning, sRGB, PCF-mjuka skuggor (hög kvalitet), dimma, partikel- och ljuseffekter. Samtliga texturer, modeller, himmel, planet, holo-ringar och skyltar ritas procedurellt med Canvas och geometri.
- **Ljud:** Vapen, explosioner, träffar, fotsteg, pickups, fram- och återuppståndelse samt UI använder 44 gratis CC0-ljud från OpenGameArt och Kenney: riktiga gevärsskott (The Free Firearm Sound Library), kanonskott och explosioner (Battle at Sea m.fl.), metalliska fotsteg, omladdnings- och mekanikljud, metallträffar, elgnistor samt mänskliga stön och skrik. De tre energivapnen behåller en sci-fi-karaktär genom extra Kenney-lager ovanpå inspelningarna: plasmageväret blandar riktig zap med laserSmall, railgunen lägger laserLarge över gevärsskottet och blixtgeväret blandar gnistor med digitala zap- och forceField-ljud. Övriga vapen och världsljud är renodlat realistiska inspelningar; flera av dem lagras och blandas lager på lager (t.ex. raket=kannon+raketmotor+start, explosion=kanonträff+mekanisk explosion+fjärrskräll). Proven ligger både som filer i `sounds/` och inbäddade i `js/sfx-data.js`, så de fungerar via `file://` utan nätverk. Web Audio spelar upp dem med RMS-normalisering, peak-tak, panorering, distansdämpning, tonhöjdsvariation och en lätt procedurisk rumsreverb för världsljud; om ett prov inte kan avkodas finns den tidigare syntesen kvar som reserv, och hjärtslag, nedräkning och musikaliska sting är fortfarande syntetiserade. Licenser och källor finns i `sounds/CREDITS.md` (CC0 1.0, ingen attribuering krävs).
- **Fysik:** Egen rörelsekod med stegupptagning (0,56 m), mjuk kameraövergång vid trappsteg, kollisioner mot axis-aligned boxar, luftkontroll, rocket-jump-impulser och jump pads med bana. Ingen fallskada.
- **Botarna:** Väger samman avstånd, synfält, vapenmatchning och målval, följer A*-vägar över kartans navigationsnät (325 noder i Rift Arena, 276 noder i Djungeltemplet – mark, plattformar, trappor, terrasser, tempelnivåer och jump pads), duckar i strid, förutser målrörelse och använder sina vapens olika egenskaper.
- **Felsökning:** Spelet exponerar `window.RIFT` i konsolen (t.ex. `RIFT.state`, `RIFT.player`, `RIFT.bots`).

---

## Felsökning

- **”Kunde inte starta 3D-motorn”** – kontrollera att webbläsaren har WebGL och hårdvaruacceleration påslagen, eller prova en annan webbläsare.
- **Musen rör sig inte i spelet** – klicka på spelplanen så att muspekaren låses. I vissa webbläsare kan du behöva vänta en kort stund efter att du tryckt `Esc` innan muslåset tillåts igen.
- **Inget ljud** – ljudet aktiveras vid första knapptryckningen i menyn; kontrollera även volymreglaget i inställningar och flikens ljud.
- **Låg bildfrekvens** – byt grafik till **Prestanda** i inställningarna och stäng av FPS-räknaren om du vill ha en renare bild.

Lycka till i arenan!
