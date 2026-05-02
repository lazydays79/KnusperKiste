# Web Frontend

Diese Datei beschreibt das Web Frontend von Knusperkiste. Sie ist normativ —
Agents müssen sich an die hier dokumentierten Festlegungen halten und diese
Datei beim Treffen neuer Entscheidungen aktualisieren.

## Zweck und Verantwortlichkeiten

Das Web Frontend ist die einzige End-User-Oberfläche von Knusperkiste. Es deckt in der ersten Iteration die folgenden User-Flows vollständig ab:

* **Rezeptliste** mit Pagination, Sortierung und Filtern (`q`, `program`, `durationMin`, `durationMax`) — spiegelt 1:1 den `GET /api/v1/recipes`-Endpunkt des Backends.
* **Rezept anlegen** über ein Formular, das gegen dasselbe Schema validiert wie das Backend.
* **Rezept-Detailansicht** (read-only) für ein einzelnes Rezept.
* **Rezept bearbeiten** über ein vorbefülltes Formular (Vollersatz via `PUT`, kein Teilupdate — passend zu „kein `PATCH`" im Backend).
* **Rezept löschen** mit expliziter Bestätigung.
* **Dark-Mode-Toggle** mit Persistenz der User-Präferenz.

Es gibt **einen** Nutzungstyp: Single-User im Heimnetz, ohne Authentifizierung (analog zum Backend-Doc, Sektion „Sicherheit & Auth"). Multi-User-Aspekte (Owner-Felder, Zugriffsrechte) sind explizit nicht im Scope.

Nicht im Scope der ersten Iteration: Bilder/Uploads, Offline-Fähigkeit/PWA, Drucken, Export, Mehrsprachigkeit.

## Technologie-Stack

* Sprache: **TypeScript 5.x** mit `strict: true`
* Framework: **React 18+** (funktionale Komponenten, Hooks; keine Class-Components)
* Rendering-Modell: **Single Page Application (SPA)**, statisch ausgeliefert. Kein SSR, kein SSG.
* Build-Tool / Bundler: **Vite 5+**
* Paketmanager: **pnpm** (Lockfile `pnpm-lock.yaml` ist im Repo zu committen)
* Routing: **React Router 6+** (Data-Router-API mit `createBrowserRouter`)
* Server-State: **TanStack Query (React Query) v5** für Caching, Refetching, Pagination
* HTTP-Client: **`openapi-fetch`** auf Basis der via **`openapi-typescript`** generierten Typen aus dem Backend-OpenAPI-Dokument
* Forms / Client-Validation: **React Hook Form** + **Zod** (`@hookform/resolvers/zod`)
* Styling: **Tailwind CSS 3+**, eigene UI-Primitives unter `src/components/ui/` (Button, Input, Select, Dialog, …) — **keine** externe Komponentenbibliothek
* Variants: **`class-variance-authority`** (cva) für typisierte Variant-Matrizen der Primitives (z. B. Button `variant`/`size`)
* Notifications / Toasts: **`sonner`**, gekapselt in einem dünnen Wrapper unter `src/components/ui/toast.tsx`, der Position, Status-Farben und String-Quelle aus `src/strings/` durchreicht
* Testrunner (Unit / Component): **Vitest** mit **Testing Library** (`@testing-library/react`, `@testing-library/user-event`, `@testing-library/jest-dom`) und **jsdom**
* Coverage-Tool: **`@vitest/coverage-v8`**, Schwelle ≥ 95 % Line und Branch wird in `vitest.config.ts` als `coverage.thresholds` hart erzwungen — `vitest run --coverage` schlägt sonst fehl
* HTTP-Mocking in Tests: **MSW (Mock Service Worker) 2.x** — die generierten OpenAPI-Typen werden auch in den Mocks verwendet, damit Mock-Drift gegenüber dem Backend-Schema sofort sichtbar wird
* E2E-Tests: **Playwright**, fährt das gebaute Frontend (`vite preview` oder das nginx-Image) gegen ein echtes Backend, das via **Testcontainers** (`@testcontainers/mariadb`) eine MariaDB hochzieht
* Linter: **ESLint 9** (Flat Config) mit `@typescript-eslint`, `eslint-plugin-react`, `eslint-plugin-react-hooks`, `eslint-plugin-jsx-a11y`
* Formatter: **Prettier**, mit `prettier-plugin-tailwindcss` für deterministische Klassen-Reihenfolge
* Typecheck: **`tsc --noEmit`** (separater CI-Schritt)

## Pfad im Repo

Der Code für das Frontend liegt im Repository im Verzeichnis `frontend/`. Backend (`backend/`) und Frontend (`frontend/`) sind **unabhängige** Pakete, jedes mit eigenem `package.json` und eigenem `pnpm-lock.yaml`. Es gibt **keinen** pnpm-Workspace.

## Befehle

| Aufgabe | Befehl |
|---|---|
| Install | `pnpm install --frozen-lockfile` |
| Build | `pnpm run build` |
| Dev-Server | `pnpm dev` |
| Test | `pnpm test` |
| Test mit Coverage | `pnpm test:coverage` |
| E2E-Tests | `pnpm test:e2e` |
| Lint | `pnpm lint` |
| Typecheck | `pnpm typecheck` |
| OpenAPI-Typen generieren | `pnpm api:generate` |
| Preview gebauter Build | `pnpm preview` |
| Bundle-Budget pr\u00fcfen | `pnpm size` |

Die konkreten npm-Skripte werden beim Anlegen der Komponente in `frontend/package.json` definiert und müssen mit dieser Tabelle übereinstimmen.

## Verzeichnisstruktur

Verbindliche Grobstruktur unter `frontend/src/`:

```
frontend/
  public/                       # statische Assets, die unverändert ins Build wandern
  src/
    api/                        # generierte OpenAPI-Typen + openapi-fetch-Client
      generated.ts              # von openapi-typescript erzeugt, im Repo committet, nicht von Hand editieren
      client.ts                 # openapi-fetch-Instanz, baseUrl '/api/v1', Fehler-Mapping
    components/
      ui/                       # Primitives (Button, Input, Select, Dialog, …)
      recipe/                   # rezept-spezifische Komponenten (RecipeForm, RecipeListRow, …)
    hooks/                      # eigene Hooks (z. B. useRecipesQuery, useDeleteRecipeMutation)
    pages/                      # Routen-Komponenten
    routes/                     # React-Router-Konfiguration
    strings/                    # zentrale UI-Strings (siehe „UI-Sprache und i18n")
    lib/                        # framework-unabhängige Utilities (Formatter, Validators, errorMapping)
    test/                       # Test-Setup (jest-dom, MSW-Server, etc.)
    main.tsx                    # Bootstrap-Entry; aus der Coverage ausgenommen
    App.tsx                     # Root-Layout
  index.html
  openapi.json                  # vom Backend gezogenes OpenAPI-Dokument, im Repo committet
  vite.config.ts
  vitest.config.ts
  tailwind.config.ts
  postcss.config.js
  eslint.config.js
  tsconfig.json
  tsconfig.build.json
  Dockerfile
  nginx.conf                    # nginx-Config inkl. SPA-Fallback
  package.json
  pnpm-lock.yaml
  .env.example
```

Tests liegen **neben** dem getesteten Modul als `*.test.ts` / `*.test.tsx`. Ausnahme: E2E-Tests liegen unter `frontend/e2e/`.

## UI-Sprache und i18n

* UI-Texte sind **Deutsch** (siehe [../../AGENTS.md](../../AGENTS.md)).
* Strategie: **einsprachig DE ohne i18n-Library**. Alle benutzersichtbaren Texte werden als TypeScript-Konstanten in einem zentralen Modul `src/strings/de.ts` gepflegt. Kein deutsches Literal darf direkt in JSX, in `aria-*`-Attributen, in `title`/`placeholder` oder in Toast-/Error-Aufrufen stehen.
* Format: flacher, namespaced Default-Export, z. B.
  ```ts
  export const strings = {
    common: { save: 'Speichern', cancel: 'Abbrechen', delete: 'Löschen', /* … */ },
    recipeList: { title: 'Rezepte', empty: 'Noch keine Rezepte angelegt.', /* … */ },
    recipeForm: {
      labelName: 'Name',
      errorTemperatureRange: 'Die Temperatur muss zwischen 30 und 250 °C liegen.',
      /* … */
    },
    /* … */
  } as const;
  ```
* Die Programm- und Fach-Enum-Werte (`AIRFRY`, `OBEN`, …) sind in JSON/Code stabil; ihre **Anzeige** im UI erfolgt über einen Mapper unter `src/strings/enums.ts`. Die Mapper sind exhaustiv getestet.
  * **Programm-Labels:** Es werden die **englischen Enum-Begriffe** als sichtbare Labels verwendet (`AIRFRY`, `ROAST`, `BAKE`, `GRILL`, `REHEAT`, `DRY`, `PROOF`). Das sind keine zu übersetzenden UI-Texte, sondern Eigennamen — sie entsprechen 1:1 der Beschriftung auf der Heißluftfritteuse, mit der die App genutzt wird, und sollen so wiederfindbar bleiben. Diese Ausnahme zur „UI auf Deutsch"-Regel ist explizit dokumentiert.
  * **Fach-Labels:** `OBEN → 'Oben'`, `UNTEN → 'Unten'`, `EGAL → 'Beliebig'`.
* Eine ESLint-Regel (`no-restricted-syntax` o. ä.) verbietet deutsche Umlaute und längere String-Literale in `.tsx`-Dateien außerhalb von `src/strings/`. Verstöße brechen den Lint-Build.
* Datums- und Zahlenformate werden über `Intl.DateTimeFormat` / `Intl.NumberFormat` mit fester Locale `de-DE` formatiert. Zeiten aus dem Backend (UTC) werden in der Anzeige in lokale Zeit konvertiert; Eingabefelder erwarten keine Zeitangaben (`lastChanged` ist read-only).

## Styling

* **Tailwind CSS** als einzige Styling-Schicht. Keine zusätzlichen CSS-in-JS-Lösungen.
* Konfiguration in `tailwind.config.ts`. Theme-Tokens (Farben, Spacing, Radien, Schatten, Typografie) werden zentral dort definiert; einzelne Komponenten verwenden **keine** Magic-Number-Werte (`mt-[13px]` o. ä.) — nur Theme-Werte.
* **Dark Mode** über `darkMode: 'class'`. Die Klasse `dark` wird auf `<html>` gesetzt; Logik siehe nächste Sektion.
* Eigene UI-Primitives leben unter `src/components/ui/`. Sie kapseln Tailwind-Klassen und stellen typisierte Props bereit. Composition über Props, kein Variants-Lib (`class-variance-authority` o. ä.) als verpflichtender Standard — falls eingeführt, hier dokumentieren.
* Klassen-Reihenfolge wird durch `prettier-plugin-tailwindcss` automatisch normalisiert.
* **A11y** ist Pflicht: alle interaktiven Elemente sind tastaturbedienbar, haben sichtbaren Fokus-Stil, und Form-Felder sind mit `<label>`-Elementen verbunden. `eslint-plugin-jsx-a11y` ist im Lint-Ruleset aktiv. Kontrast-Ziel ist **WCAG 2.1 AA** (4.5:1 für Body-Text, 3:1 für Large-Text und nicht-textuelle UI-Elemente) auf beiden Themes; Token-Paare im Theme werden gegen diese Schwelle getestet.

Konkrete visuelle Festlegungen — Farb-Tokens, Typo-Skala, Radien, Schatten, Motion — sind in der nächsten Sektion „Visual Theme" beschrieben.

### Dark-Mode-Verhalten

* Persistenz: `localStorage`-Schlüssel `kk-theme` mit Werten `'light' | 'dark' | 'system'`. Default beim ersten Besuch: `'system'`.
* `'system'` folgt `window.matchMedia('(prefers-color-scheme: dark)')` und reagiert live auf System-Wechsel. Liefert das Match-Media kein Ergebnis (z. B. ältere Browser oder Privacy-Modi), gilt **`'light'`** als Fallback — passend zum warm-appetitlichen Erstkontakt.
* In `index.html` läuft ein **inline Bootstrap-Skript** (synchron, vor dem React-Bundle), das den initialen Theme-Wert aus `localStorage` liest und die `dark`-Klasse setzt. Damit gibt es **keinen Flash of Wrong Theme** beim Reload.
* Der Dark-Mode-Toggle in der UI ist ein einzelner **Cycle-Button** im Header, der zwischen `'light' → 'dark' → 'system' → 'light'` zykelt. Das Icon spiegelt den aktuell gewählten Modus (Sonne / Mond / Monitor); das `aria-label` benennt den aktuellen Modus und kündigt den nächsten Wechsel an. Der gewählte Wert wird in `localStorage` geschrieben und sofort angewandt.

## Visual Theme

Knusperkiste trägt einen bewussten visuellen Charakter: **„knusprig & appetitlich"** — eine warme, AirFryer-nahe Bildwelt, kombiniert mit einem aufgeräumten, datennahen Layout in der Linie produktiver Tools (Linear-artig). Die folgenden Festlegungen sind **normativ** und werden 1:1 als Tokens in `tailwind.config.ts` abgebildet.

### Charakter & Referenz

* **Stimmung:** warm, lebensmittelnah, ohne Kitsch. Die Leitfarbe greift die Maillard-Bräune des AirFryers auf; die Neutraltöne erinnern an warmen Sand bzw. helles Holz, nicht an kaltes Grau.
* **Layout-Referenz:** Linear-artig — viel Weißraum, klare Hierarchie, ruhige Tabellen/Listen, dezente Trennlinien statt schwerer Boxen.
* **Reduktion vor Dekoration:** Farbe ist Akzent, nicht Fläche. Volle Akzentfarbe trägt nur der primäre Call-to-Action und ausgewählte aktive Zustände.

### Farb-Tokens

Alle Farben sind als semantische Tokens benannt; die konkreten Hex-Werte sind die **Startwerte** und können beim Implementieren um ±5 % Helligkeit nachjustiert werden, sofern die Kontrast-Schwelle (WCAG AA) gewahrt bleibt. Jede Anpassung wird hier eingetragen.

#### Brand- und Akzentfarben

| Token | Light | Dark | Verwendung |
|---|---|---|---|
| `brand.50` … `brand.900` (Krusten-Orange-Skala) | Skala um Basis `#D2691E` | gleiche Skala, im Dark-Mode wird `brand.400` als Akzent verwendet | Primärer CTA, aktive Tabs, Fokus-Akzente, Hover-Highlights |
| `brand.DEFAULT` | `#D2691E` (≈ `brand.600`) | `#E8884A` (≈ `brand.400`) | Standard-Akzent in Light/Dark; sichert Kontrast auf jeweiliger Hintergrundfläche |
| `herb.DEFAULT` (Olivgrün, sekundär) | `#6B7A3A` | `#9DAB6A` | Sekundäre Buttons, Info-Tags, ruhige Hervorhebungen |

Olivgrün ist die einzige sekundäre Akzentfarbe und wird **sparsam** eingesetzt — primär für nicht-CTA-Aktionen, Info-Hinweise und tonale Badges.

#### Neutraltöne (warm)

Die Neutralskala ist **bewusst nicht das Tailwind-Default-Slate**. Sie hat einen leichten Gelb-/Braunstich, damit der warme Charakter erhalten bleibt.

| Token | Light | Dark | Verwendung |
|---|---|---|---|
| `surface.base` | `#FAF6F0` (warmes Off-White) | `#1C1612` (sehr dunkles, warmes Anthrazit-Braun) | App-Hintergrund |
| `surface.raised` | `#FFFFFF` | `#241D18` | Karten, Dialoge, erhöhte Flächen |
| `surface.sunken` | `#F2EBE0` | `#15110D` | Tabellen-Streifen, eingelassene Bereiche |
| `border.subtle` | `#E8DFCF` | `#3A2F26` | Dezente Trennlinien |
| `border.strong` | `#C9BBA5` | `#54453A` | Aktive Eingabefelder, Fokusrahmen-Basis |
| `text.primary` | `#2A2118` | `#F1E8DC` | Standard-Body-Text |
| `text.secondary` | `#6B5A47` | `#B9A992` | Sekundäre Labels, Captions |
| `text.muted` | `#8C7B66` | `#8E7E69` | Hilfstexte, deaktivierte Elemente |

Im Dark-Mode wird **kein** reines Schwarz und im Light-Mode kein reines Weiß als Hintergrund verwendet — der warme Stich ist Teil der Marke.

#### Status-Farben (themen-warm)

Status-Tokens bleiben im Kosmos der Marke; sie sind **nicht** dieselben Hues wie der Brand-Akzent, damit Erfolg/Warnung/Fehler nicht mit dem CTA verwechselt werden.

| Token | Light | Dark | Verwendung |
|---|---|---|---|
| `status.success` | `#3F6E3A` (Kräutergrün, dunkler/satter als `herb`) | `#7AB070` | Erfolgs-Toasts, „Gespeichert"-Hinweise |
| `status.warning` | `#B8801A` (Bernstein) | `#E2A848` | Warnungen, nicht-kritische Hinweise |
| `status.danger` | `#A8331E` (tiefes Tomatenrot) | `#E36A52` | Fehlermeldungen, Lösch-CTA, Validierungsfehler |
| `status.info` | `herb.DEFAULT` | `herb.DEFAULT` (Dark-Variante) | Neutrale Hinweise; teilt sich Token mit `herb`, weil Info im warmen Kosmos genau das Olivgrün ist |

`status.danger` darf farblich **nicht** in den Bereich des Brand-Orange driften (Hue-Abstand ≥ 25°), damit ein Lösch-Button auch ohne Lesen visuell als gefährlich erkennbar bleibt.

### Typografie

* **Schriftfamilie:** ein einziger Sans-Serif-Stack. Primär **Inter** (selbst gehostet, `woff2`, mit `font-display: swap`); Fallback-Stack: `system-ui, -apple-system, "Segoe UI", Roboto, sans-serif`. Keine Web-Font-Downloads von Drittanbieter-CDNs (DSGVO + Reproducibility).
* **Skala (kompakt-modern):**

  | Token | Größe | Line-Height | Verwendung |
  |---|---|---|---|
  | `text-caption` | 12 px | 1.4 | Hilfstexte, Tabellen-Caption |
  | `text-small` | 13 px | 1.5 | Sekundärer Body, Form-Hints |
  | `text-body` | 14 px | 1.55 | Standard-Body |
  | `text-lead` | 16 px | 1.5 | Hervorgehobene Body-Passagen |
  | `text-h3` | 18 px | 1.3 | Sektions-Überschrift |
  | `text-h2` | 22 px | 1.25 | Seiten-Sub-Headline |
  | `text-h1` | 28 px | 1.2 | Seiten-Headline |

* **Gewichte:** 400 (Body), 500 (Labels, Tabs), 600 (Headlines, primärer CTA-Text). Keine 700 oder höher — bleibt zur warmen Stimmung passend ruhig.
* **Tabular Numerals:** in Tabellen-Spalten mit Zahlen (Temperatur, Dauer) wird `font-variant-numeric: tabular-nums` gesetzt, damit Spalten optisch ausgerichtet sind.

### Form-Sprache: Radien, Schatten, Spacing

* **Radien:**
  * `radius-sm` = 6 px (Inputs, kleine Pills)
  * `radius-md` = 10 px (Buttons, Cards)
  * `radius-lg` = 14 px (Dialoge, große Container)
  * `radius-full` = 9999 px (Tag-Pills, Avatare — nicht für Buttons)
* **Schatten:** weich, mit warmem Stich. Keine harten Schwarz-Schatten.
  * `shadow-sm`: `0 1px 2px rgba(60,40,20,0.06)`
  * `shadow-md`: `0 4px 12px rgba(60,40,20,0.08)`
  * `shadow-lg`: `0 12px 32px rgba(60,40,20,0.12)`
  * Im Dark-Mode werden Schatten reduziert (`opacity * 0.5`) — Tiefe entsteht dort eher über `surface.raised` vs. `surface.base`.
* **Spacing:** Tailwind-Default-Skala bleibt; eigene Tokens `space-section` (32 px) und `space-stack` (16 px) für vertikalen Rhythmus zwischen Sektionen bzw. innerhalb eines Stacks.
* **Layout-Container:** Hauptinhalt ist auf **max. 1100 px Breite** zentriert, mit `px-6` (Mobile) bis `px-8` (≥ md) Seitenpadding. Breitere Viewports zeigen warmes `surface.base` links und rechts.

### Komponenten-Spezifika

* **Buttons:**
  * Primär: gefüllt mit `brand.DEFAULT`, Text in `surface.raised` (Light) bzw. `surface.base` (Dark). Hover: eine Stufe dunkler im Light, eine Stufe heller im Dark. Fokus: 2 px Outline in `brand.DEFAULT` mit 2 px Offset auf `surface.base`.
  * Sekundär: Outline-Stil, Border `border.strong`, Text `text.primary`. Hover füllt mit `surface.sunken`.
  * Tertiär (Ghost): nur Text in `brand.DEFAULT`, Hover: `brand.50`-Hintergrund.
  * Destruktiv: gefüllt mit `status.danger`. Wird ausschließlich in Lösch-Bestätigungs-Dialogen eingesetzt.
* **Inputs:** `surface.raised`-Hintergrund, `border.subtle`-Rahmen, im Fokus `border.strong` + Akzent-Outline. Validierungsfehler tauschen den Rahmen auf `status.danger` und zeigen einen Hint-Text in derselben Farbe darunter.
* **Tags / Badges (Programm- und Fach-Visualisierung):** abgerundete Pills (`radius-full`), kleines Padding (`px-2 py-0.5`), `text-caption` mit Gewicht 500. Programm-Werte erhalten **tonale Hintergründe** aus einer dedizierten Programm-Skala — gedämpfte, nicht-leuchtende Varianten der Theme-Farben:

  | Programm | Farb-Familie (Light) | Farb-Familie (Dark) |
  |---|---|---|
  | `AIRFRY` | warm Bernstein (gedämpft) | gedämpftes Bernstein |
  | `ROAST` | tiefes Krusten-Braun | helleres Krusten-Braun |
  | `BAKE` | warmer Sand | warmer Sand (heller) |
  | `GRILL` | Tomatenrot (gedämpft) | Tomatenrot (heller) |
  | `REHEAT` | Olivgrün (gedämpft) | Olivgrün (heller) |
  | `DRY` | hellbeige | hellbeige (heller) |
  | `PROOF` | gedämpftes Gelb | gedämpftes Gelb (heller) |

  Die Hex-Werte sind in `src/styles/theme.css` als CSS-Custom-Properties (`--color-program-<programm>-bg/-fg`) definiert und über `tailwind.config.ts` als `bg-program-*-bg` / `text-program-*-fg`-Klassen verfügbar. Aktuelle Werte (alle Paare erfüllen WCAG AA, geprüft in `src/lib/contrast.test.ts`):

  | Programm | Light bg / fg | Dark bg / fg |
  |---|---|---|
  | `AIRFRY` | `#F4D9A8` / `#5A3A0E` | `#E8B870` / `#1F1408` |
  | `ROAST` | `#C49477` / `#2E1A0E` | `#C49B7A` / `#1A0E08` |
  | `BAKE` | `#E8DCC2` / `#4A3A20` | `#D8C8A0` / `#1F1808` |
  | `GRILL` | `#E5A8A0` / `#4A1410` | `#E5938A` / `#1F0A08` |
  | `REHEAT` | `#BFC8A0` / `#2E3A10` | `#B0BC85` / `#181F08` |
  | `DRY` | `#EDE3D0` / `#5A4A30` | `#DAD0B8` / `#1F1808` |
  | `PROOF` | `#E8DDA8` / `#4A3A0E` | `#DCC880` / `#1F1808` |

  Die Zuordnung Programm → Farb-Familie ist Teil der Strings/Mapper-Quelle (`src/strings/enums.ts`) und in Tests verankert.
  Fach-Werte (`OBEN`/`UNTEN`/`EGAL`) werden als monochrome Pills in `surface.sunken` mit `text.secondary` dargestellt — sie sind eher Metadaten als Programmcharakteristik.
* **Tabellen / Listen:** Zebra-Streifen über `surface.sunken`, Hover-Highlight in `brand.50` (Light) / `brand.900` mit niedriger Opazität (Dark). Sortierbare Spalten zeigen ein Lucide-`ArrowUp`/`ArrowDown` neben dem Spaltentitel.
* **Dialoge:** zentriert, `surface.raised` mit `radius-lg` und `shadow-lg`. Backdrop in `rgba(60,40,20,0.5)` (warm, nicht reines Schwarz).
* **Toasts:** umgesetzt mit **`sonner`** über einen Wrapper unter `src/components/ui/toast.tsx`. Visuell: `surface.raised` mit linker Akzentleiste in `status.*`, Auto-Dismiss nach 5 s, manuell schließbar. Fokus geht beim Erscheinen **nicht** automatisch zum Toast (sonst Tastatur-Falle); ARIA-Live-Region wird durch sonner gestellt und im Wrapper auf `aria-live="polite"` für Erfolg/Info und `aria-live="assertive"` für `status.danger` gesetzt. Strings stammen ausschließlich aus `src/strings/`. Position siehe „Responsive Design" (Mobile oben, ≥ `sm` rechts unten).

### Icons & Illustrationen

* **Aktions-Icons:** **Lucide** (`lucide-react`). Strichstärke 1.5, Größe `16 px` neben Body-Text, `20 px` in Buttons, `24 px` für eigenständige Icon-Buttons. Icons übernehmen die aktuelle Textfarbe (`currentColor`).
* **Empty-State-Illustration:** ein einziges, themen-spezifisches Inline-SVG: ein **stilisiertes AirFryer-Körbchen** als Linienzeichnung, monochrom in `brand.DEFAULT`, ca. 160 × 160 px. Wird genutzt, wenn die Liste leer ist (vor erster Nutzung) sowie auf der 404-Seite. Das SVG lebt unter `src/components/illustrations/EmptyBasket.tsx` als React-Komponente und ist in Tests auf Render-Stabilität abgedeckt.
  * **Empty-State-Text (leere Liste):** Headline „Noch keine Rezepte angelegt." und CTA „Rezept anlegen" (verlinkt auf `/rezepte/neu`).
  * **404-Seiten-Text:** Headline „Nichts im Körbchen.", Subline „Diese Seite gibt es nicht." und Link „Zurück zur Rezeptliste" (auf `/`).
* **Logo / Wortmarke:** Im App-Header steht die **Wortmarke „Knusperkiste"** in `text-h2`, Gewicht 600, Farbe `text.primary`. Links davon ein kleines stilisiertes Körbchen-Symbol (vereinfachte Form der Empty-State-Illustration), in `brand.DEFAULT`.
* **Favicon:** ein einfaches, viereckiges Monogramm-Favicon. Quadrat in `brand.DEFAULT` mit `radius-md`, ein zentriertes weißes „K". Bereitgestellt als `favicon.svg` (modern) plus `favicon-32.png` und `favicon-180.png` (Apple-Touch). Kein vollständiges Logo-System — das ist explizit out-of-Scope.

### Motion

* **Default-Transitions:** `150 ms` mit `ease-out` für Hover- und Fokus-Zustandswechsel (Hintergrund, Border, Outline).
* Modal-Open-Animation: `200 ms` `ease-out`, Backdrop fade + Modal scale `0.98 → 1.0`.
* Toast-Einblendung: `180 ms` `ease-out`, Slide von rechts + fade.
* **`prefers-reduced-motion: reduce`** wird respektiert: alle Transitions und Animationen werden in diesem Fall auf `0 ms` gesetzt; Funktionalität bleibt unverändert. Das ist via Tailwind-`motion-safe:`/`motion-reduce:`-Variants und einer globalen CSS-Regel im Stylesheet umgesetzt und in Tests verifiziert.

### Token-Architektur

* Tokens leben **einmal** in `tailwind.config.ts` unter `theme.extend`. CSS-Custom-Properties (`--color-brand`, `--color-surface-base`, …) werden für Tokens generiert, die ihren Wert je Theme ändern (alle Farben, Schatten); Tailwind referenziert diese Custom-Properties. Damit hängt der Theme-Wechsel an einer einzigen `dark`-Klasse auf `<html>`.
* Die Custom-Properties werden in einem eigenen Stylesheet `src/styles/theme.css` deklariert, das von `src/main.tsx` importiert wird. Light-Werte stehen unter `:root`, Dark-Werte unter `:root.dark`.
* Token-Namen sind die **einzige zugelassene Quelle** für Farben in Komponenten — keine Hex-Werte und keine `[#abcdef]`-Tailwind-Arbitrary-Values im UI-Code. ESLint erzwingt das via Regel auf `tailwindcss/no-custom-classname` bzw. einer `no-restricted-syntax`-Regel gegen Hex-Pattern in `.tsx`-Dateien.

### Tests rund um das Theme

* Ein **Token-Snapshot-Test** verifiziert, dass `tailwind.config.ts` für jedes semantische Token sowohl einen Light- als auch einen Dark-Wert exportiert — fehlt einer, bricht der Test.
* Ein **Kontrast-Test** prüft definierte Token-Paare (`text.primary` / `surface.base`, `brand.DEFAULT` / `surface.raised`, `status.danger` / `surface.raised`, etc.) gegen WCAG AA in beiden Themes. Die Liste der geprüften Paare ist explizit; neue Token-Paare werden ergänzt, wenn Komponenten sie einführen.
* Ein **Programm-Badge-Test** stellt sicher, dass jede Program-Enum-Variante eine zugewiesene Farb-Familie und ein deutsches Label hat (Exhaustive-Mapping).
* Ein **Reduced-Motion-Test** rendert eine Komponente mit Animation und verifiziert via `matchMedia`-Mock, dass bei `reduce` keine Transitions aktiv sind.
* E2E-Smoke-Test: Theme-Wechsel light → dark → system, Reload, kein Flash.

## Responsive Design

Das Frontend muss auf **Mobiltelefonen, Tablets und Desktop-Browsern** gleichermaßen gut bedienbar sein und gut aussehen. Die folgenden Festlegungen sind normativ.

### Breakpoints

Es gilt die **Tailwind-Default-Breakpoint-Skala**:

| Token | Min-Breite | Typische Geräteklasse |
|---|---|---|
| (kein Modifier) | 0 | Mobile (Portrait, ≥ 320 px tatsächlich getestet) |
| `sm` | 640 px | Mobile Querformat / kleines Tablet |
| `md` | 768 px | Tablet Portrait |
| `lg` | 1024 px | Tablet Querformat / kleiner Desktop |
| `xl` | 1280 px | Desktop |
| `2xl` | 1536 px | Großer Desktop |

Eigene Breakpoints werden **nicht** eingeführt, ohne den Bedarf hier zu dokumentieren.

### Mobile-First-Strategie

* Alle Komponenten werden **Mobile-First** gestaltet: Default-Styles gelten für die schmalste sinnvolle Breite (≥ 320 px), Tailwind-Modifier (`sm:`, `md:`, `lg:`, `xl:`) erweitern nach oben.
* `max-*`-Modifier sind die Ausnahme und nur erlaubt, wenn ein Mobile-First-Ausdruck deutlich unleserlicher wäre. Verwendung wird im Code-Review begründet.
* Inhalte und Interaktionen **funktionieren auf Mobile vollständig** — kein Flow ist Desktop-only.

### Eingabemodus & Touch

* Das Layout berücksichtigt zusätzlich zu Breakpoints den Eingabemodus über die CSS-Media-Features `(pointer: coarse)` / `(pointer: fine)` und `(hover: hover)`. Zwei eigene Tailwind-Variants sind dafür registriert: `pointer-coarse:` und `hover-hover:`.
* **Touch-Targets:** Jedes interaktive Element (Button, Icon-Button, Link in einer Liste, Tab, Toggle, Form-Input, Pagination-Button) hat eine Mindest-Trefferfläche von **44 × 44 px**. Visuell darf das Element kleiner sein, sofern um die sichtbare Form herum genug Padding/`::before`-Hitarea liegt, um auf 44 × 44 px zu kommen. Tests verifizieren dies für die zentralen Primitives.
* **Hover-only-Aktionen sind verboten.** Aktionen, die auf Desktop nur per Hover sichtbar werden (z. B. „Bearbeiten"-Icons, die in einer Tabellenzeile beim Hovern erscheinen), müssen auf `pointer: coarse` **dauerhaft sichtbar** sein. Ein Test pro betroffener Komponente erzwingt das.
* Hover-Effekte selbst werden nur unter `(hover: hover)` aktiv (`hover-hover:bg-…`), damit Touch-Geräte keine „kleben bleibenden" Hover-Zustände nach Tap zeigen.
* `inputMode` und `type` der Form-Inputs werden semantisch gesetzt: `temperatureCelsius` und `durationMinutes` als `type="number"` mit `inputMode="numeric"`, damit Mobil-Tastaturen direkt numerisch öffnen.
* `font-size` aller Form-Inputs ist auf Mobil mindestens `16 px` — sonst zoomt iOS Safari beim Fokussieren automatisch ein.

### Layout-Verhalten je Breakpoint

* **Container:** Max-Breite `1100 px`, zentriert. Seitenpadding skaliert: `px-4` (Mobile), `px-6` (`sm`), `px-8` (`lg`).
* **Header:**
  * Mobile (< `sm`): kompakte Höhe ~ 56 px, Wortmarke + kleines Körbchen-Symbol links, primärer CTA als Icon-Button rechts (Plus-Icon, Aria-Label „Rezept anlegen"). Kein Burger-Menü.
  * `sm` und größer: Höhe ~ 64 px, Wortmarke + Symbol links, CTA als Button mit Text und Icon rechts. Theme-Toggle ist auf allen Breakpoints rechts neben dem CTA platziert.
  * Es gibt **keine** Bottom-Tab-Bar und **kein** Burger-Menü — die App hat zu wenige Routen, um eine zweite Navigations-Ebene zu rechtfertigen.
* **Liste:**
  * < `sm`: **Karten-Layout**. Jede Karte zeigt Name (groß), Programm-Badge + Fach-Badge, Temperatur und Dauer in einer Zeile mit Icons, optional ein einzeiliger Notiz-Snippet (truncated). Tap auf die Karte navigiert zur Detailansicht. Sekundäraktionen (Bearbeiten/Löschen) liegen hinter einem Icon-Button mit Bestätigungs-Sheet.
  * `sm` bis `< lg`: **Tabelle**, sichtbare Spalten: `Name`, `Programm`, `Fach`, `Temperatur`, `Dauer`, `lastChanged`. Spalte `additionalNotes` ist **ausgeblendet**; Inhalt bleibt in der Detailansicht zugänglich.
  * `lg` und größer: Tabelle mit zusätzlich sichtbarer `additionalNotes`-Spalte (gekürzt mit `title`/Tooltip auf voller Notiz). Aktions-Spalte rechts mit Edit-/Delete-Icon-Buttons.
* **Filter & Sortierung:**
  * < `md`: Filter sind in einem **Bottom-Sheet** verborgen, das über einen „Filter"-Button (mit Badge für aktive Filter-Anzahl) oben in der Liste geöffnet wird. Das Sheet schließt per Backdrop-Tap, Escape und Drag-down. Sortierung wird im selben Sheet gewählt.
  * `md` und größer: Filter und Sortierung als **inline Filterleiste** oberhalb der Liste, Felder horizontal gruppiert, mit „Zurücksetzen"-Link.
  * URL-State (siehe „URL-State der Liste") bleibt in beiden Varianten identisch — die UI ist nur eine andere Repräsentation.
* **Formulare (Neu/Bearbeiten):**
  * < `md`: einspaltig, voll-breit, Felder vertikal gestapelt, Labels über den Feldern, Inputs mit großem Touch-Padding (≥ 44 px Höhe).
  * `md` und größer: zweispaltig im Detail-Block — `temperatureCelsius` und `durationMinutes` nebeneinander, ebenso `program` und `fach`. `name` und `additionalNotes` bleiben voll-breit.
  * Submit-Buttons sind unten in einer sticky Action-Bar verankert (innerhalb des Formular-Containers), damit sie auf Mobil ohne Scrollen erreichbar bleiben.
* **Dialoge / Bottom-Sheets:**
  * < `sm`: Modal-Dialoge werden als **Bottom-Sheet** (vom unteren Bildschirmrand einfahrend, abgerundete obere Ecken) dargestellt. Backdrop deckt den restlichen Screen.
  * `sm` und größer: zentrierter Modal-Dialog (siehe „Visual Theme").
  * Sowohl Sheet als auch Dialog haben Fokus-Trap, Escape-Schließen und reservieren initialen Fokus auf den primären Aktions-Button (Ausnahme: Lösch-Bestätigung — Fokus auf „Abbrechen").
* **Toasts:**
  * < `sm`: Toasts erscheinen **oben** mittig (unter dem Header), volle Breite minus Seitenpadding. Sie kollidieren so nicht mit dem Daumenbereich am unteren Bildschirmrand und nicht mit der iOS-Tastatur.
  * `sm` und größer: rechts unten, wie in „Visual Theme" beschrieben.
* **Pagination:**
  * < `sm`: kompakt, nur „Zurück / Seite X von Y / Vor"-Variante mit Touch-tauglichen Buttons. Kein vollständiger Seitenzahlen-Strip.
  * `sm` und größer: Seitenzahlen-Strip mit Vor/Zurück, plus `pageSize`-Selector.

### Skalierung von Bildern und Icons

* **Empty-State-Illustration:** 120 px (Mobile) → 160 px (`md`) → 200 px (`xl`). Über `width`/`height` als responsive Tailwind-Klassen, das SVG selbst skaliert verlustfrei.
* **Header-Symbol (kleines Körbchen):** 20 px (Mobile) → 24 px (`md` und größer).
* **Action-Icons** (Lucide): 16 px in dichtem Body, 20 px in Buttons — gleich auf allen Breakpoints, weil Buttons selbst über das 44-px-Target ohnehin groß genug sind.

### Safe Areas (iOS / Notch)

* Header und alle vom unteren Bildschirmrand andockenden Elemente (Bottom-Sheet, Mobile-Toast-Bereich, sticky Action-Bar in Formularen) respektieren `env(safe-area-inset-top|right|bottom|left)`.
* `index.html` setzt `<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">`, damit Safe-Area-Insets verfügbar werden.
* Das App-Hintergrund-`html`-Element bekommt die Theme-Hintergrundfarbe, sodass die Bereiche **außerhalb** der Safe Area in der gleichen Farbe erscheinen wie der App-Hintergrund — kein weißer/schwarzer Notch-Rand.

### Bilder & Performance

* Aktuell werden keine Foto-Assets ausgeliefert. Wenn später Bilder dazukommen, gelten verbindlich: `srcset`/`sizes` für Pixeldichten und Viewport-Größen, `loading="lazy"` außerhalb des initialen Viewports, definierte `width`/`height` zur Vermeidung von Layout-Shift. Die Sektion ist dann zu erweitern.

### Responsive Tests

Die responsive Qualität ist Teil der Test-Suite und wird gegen drei verbindliche **Viewport-Profile** geprüft:

| Profil | Viewport | Eingabe | Repräsentiert |
|---|---|---|---|
| Mobile | 390 × 844 | touch (`pointer: coarse`) | iPhone-Klasse |
| Tablet | 820 × 1180 | touch (`pointer: coarse`) | iPad-Klasse |
| Desktop | 1440 × 900 | mouse (`pointer: fine`) | Laptop/Desktop |

* **Playwright-E2E-Suite** läuft pro User-Flow (Liste/Anlegen/Bearbeiten/Löschen/Theme-Wechsel) **einmal pro Profil**. Das ist über Playwright-Projekte konfiguriert.
* Die Tests prüfen explizit Layout-Verzweigungen über Locator-Sichtbarkeit, z. B.:
  * Auf Mobile ist der „Filter"-Button sichtbar, die inline Filterleiste **nicht**.
  * Auf Desktop ist die inline Filterleiste sichtbar, der „Filter"-Button **nicht**.
  * Auf Mobile rendert die Liste Karten (`role="list"` mit Listitems), auf Tablet/Desktop rendert sie eine Tabelle (`role="table"`).
  * Auf Mobile ist die Spalte `additionalNotes` nicht im DOM bzw. visuell ausgeblendet; auf Desktop sichtbar.
* **Component-Tests** decken zusätzlich responsive Helfer-Hooks (`useMediaQuery`, falls eingeführt) und Touch-Target-Größen der Primitives ab. Touch-Target-Tests messen die computed `min-height`/`min-width` der gerenderten Elemente und schlagen fehl, wenn unter 44 px.
* **Visual-Regression-Snapshots** sind nicht verbindlich, dürfen aber auf Wunsch ergänzt werden — sie sind separat zu pflegen, damit Theme-Anpassungen nicht reihenweise Tests brechen.

## API-Anbindung

* **Origin:** Frontend und Backend laufen unter derselben Origin, das Routing erfolgt über den Ingress (`/api/*` → Backend, alles andere → Frontend-Container, siehe [helm-chart.md](helm-chart.md)).
* **Basis-URL:** Das Frontend ruft **immer** relative Pfade unter `/api/v1` auf. Es gibt **keine** Build-Zeit- und keine Runtime-Konfiguration der API-URL.
* **Dev-Server:** `vite.config.ts` definiert einen Proxy `'/api' → 'http://localhost:3000'` — der Default-Port des Backends. Der Wert ist im Frontend-Code hartkodiert; lokale Abweichungen erfordern eine Anpassung der `vite.config.ts`.
* **Auth:** keine — der Heimnetz-Betrieb ist anonym, der Browser sendet keine `Authorization`-Header.
* **Fehler-Mapping:** Alle Fehlerantworten des Backends sind `application/problem+json` nach RFC 9457 (siehe Backend-Doc, Sektion „Fehler-Payload-Format"). Ein zentraler Mapper unter `src/lib/errors.ts` übersetzt das `type`-Feld (englischer URI-Slug, stabil) in die UI-Behandlung:
  * `validation-failed` → Inline-Feldfehler im Formular auf Basis von `errors[].path`. Falls kein Mapping greift, wird `detail` als globale Fehlermeldung gezeigt.
  * `recipe-not-found` → Routing auf eine 404-Seite mit der Meldung aus `strings`.
  * `database-unavailable` → globaler Banner oben in `status.warning`-T\u00f6nung mit dem festen Wording **„Verbindung zum Server unterbrochen \u2014 versuche es gleich wieder."** (in `src/strings/de.ts` als `errors.databaseUnavailable`). Die mutierende Aktion bleibt fehlgeschlagen; React Query versucht **keine** automatischen Retries auf 5xx (siehe „Server-State"). Sobald wieder eine erfolgreiche Antwort kommt, blendet der Banner sich automatisch aus.
  * Alle anderen → generische Fehlermeldung mit `detail`.

  Tests prüfen jedes der genannten Mappings explizit gegen die Problem-Typen aus dem Backend-Doc.
* **Trace-Korrelation:** Der HTTP-Client lehrt sich keine eigenen Header an; falls das Backend eine `x-request-id` zurückgibt (siehe Backend-Doc, „Access-Log"), wird sie bei sichtbaren Fehlerausgaben im UI mit angezeigt, damit Logs auffindbar bleiben.

### OpenAPI-Typen-Generierung

* Quelle der Wahrheit ist das vom Backend ausgelieferte Dokument unter `GET /openapi.json`.
* Im Repo lebt eine Datei `frontend/openapi.json`, die **committet** ist und im CI aktualisiert wird:
  1. Backend-Container wird im CI gestartet (gegen eine ephemere MariaDB),
  2. `curl http://backend:3000/openapi.json > frontend/openapi.json`,
  3. `pnpm api:generate` erzeugt `frontend/src/api/generated.ts` via `openapi-typescript`,
  4. Wenn sich `openapi.json` oder `generated.ts` ändern, schlägt der CI-Step **„API-Drift-Check"** fehl, bis der Diff committet ist.
* Es gibt **keine** dynamische Schema-Holung beim Frontend-Build — der Build ist reproduzierbar ohne laufendes Backend.
* Der `openapi-fetch`-Client unter `src/api/client.ts` ist die **einzige** Stelle im Frontend, die `fetch` direkt aufruft. Alle Aufrufe in Hooks und Komponenten gehen ausschließlich über diesen Client.

### Server-State (React Query)

* `QueryClient` mit defaults:
  * `retry: false` für Mutations.
  * `retry`: maximal 2 für Queries auf transiente Fehler (Netzwerkfehler, 5xx **außer** 503 mit `database-unavailable` — letzteres wird **nicht** retryt, der UI-Banner übernimmt).
  * `staleTime`: 30 s für Listen, 0 für Detailansichten beim Bearbeiten (frische Daten beim Vorbefüllen).
  * `refetchOnWindowFocus: true`.
* Query-Keys folgen dem Schema `['recipes', 'list', { page, pageSize, sortBy, order, q, program, durationMin, durationMax }]` bzw. `['recipes', 'detail', id]`. Mutations invalidieren explizit die betroffenen Keys; **keine** Optimistic Updates — nach Erfolg wird neu geladen.

## Routing

URL-Pfade sind **deutsch**, da sie für Endnutzer:innen sichtbar sind. Routing erfolgt über React Router mit `createBrowserRouter`.

| Pfad | Komponente | Zweck |
|---|---|---|
| `/` | `RecipeListPage` | Liste mit Pagination/Filter/Sort |
| `/rezepte/neu` | `RecipeNewPage` | Formular „Rezept anlegen" |
| `/rezepte/:id` | `RecipeDetailPage` | Read-only Detailansicht |
| `/rezepte/:id/bearbeiten` | `RecipeEditPage` | Formular „Rezept bearbeiten" (vorbefüllt) |
| `*` | `NotFoundPage` | 404 |

* `:id` ist die numerische Backend-ID. Nicht-numerische `:id`-Werte rendern direkt die 404-Seite, ohne Backend-Aufruf.
* Beim Bearbeiten/Löschen wird nach Erfolg per `navigate('/')` zur Liste zurückgekehrt; ein Toast bestätigt die Aktion.
* SPA-Fallback ist auf der nginx-Seite konfiguriert (siehe „Container-Image"): jede unbekannte Route liefert `index.html` aus, damit Deep-Links nach Reload funktionieren.

### URL-State der Liste

Die Listenansicht spiegelt ihren kompletten Zustand in die URL als Query-Parameter, 1:1 zu den Backend-Parametern:

* `page` (Integer ≥ 1, Default `1`)
* `pageSize` (`10 | 20 | 50 | 100`, Default `20`)
* `sortBy` (`name | lastChanged`, Default `lastChanged`)
* `order` (`asc | desc`, Default `desc`)
* `q` (String, leer = nicht gesetzt)
* `program` (Enum, leer = nicht gesetzt)
* `durationMin`, `durationMax` (Integer 5–999, leer = nicht gesetzt)

Defaults werden **nicht** in die URL geschrieben; nur abweichende Werte erscheinen, damit URLs lesbar bleiben. Ungültige Query-Werte werden auf den Default zurückgesetzt und durch eine `replaceState`-Navigation aus der URL entfernt.

## Forms & Validation

* Alle mutierenden Formulare nutzen **React Hook Form** mit Zod-Resolver.
* Es gibt **eine** Quelle der Validation-Wahrheit pro Feld: ein Zod-Schema unter `src/lib/recipeSchema.ts`, das die Backend-Wertebereiche aus dem Backend-Doc spiegelt:
  * `name`: nach Trim 1–200 Zeichen, reines Whitespace ungültig.
  * `program`: einer der definierten Enum-Werte.
  * `fach`: einer der definierten Enum-Werte.
  * `temperatureCelsius`: Integer, 30–250.
  * `durationMinutes`: Integer, 5–999.
  * `additionalNotes`: optional, 0–4096 Zeichen.
  * Felder, die das Backend setzt (`id`, `lastChanged`), sind **nicht** Teil des Submit-Schemas.
* Tests prüfen jedes Wertebereichs-Boundary (sowohl gültig als auch ungültig auf jeder Grenze) und referenzieren im Testnamen die Quelle, z. B. `web-frontend.md §Forms: durationMinutes 5–999`.
* Server-Fehler vom Typ `validation-failed` werden über `errors[].path` in `setError` der jeweiligen Felder eingespielt — das Frontend zeigt damit auch Fehler an, die nur das Backend prüft (z. B. künftige Cross-Field-Regeln).
* Submit ist während der Mutation deaktiviert, danach wird zur Detail- oder Listenseite navigiert.
* Beim Bearbeiten wird das Formular aus dem `GET /api/v1/recipes/{id}`-Response vorbefüllt; während des Ladens wird ein Skeleton/Spinner gezeigt, kein leeres Formular.

### Lösch-Bestätigung

Löschen erfolgt nur über einen Bestätigungs-Dialog mit explizitem „Löschen"-Button. Der Dialog ist tastaturbedienbar (Escape schließt, Fokus-Trap), das Standard-Fokus-Element ist „Abbrechen".

## Konfiguration

Das Frontend hat **keine** Runtime-Konfiguration. Die einzigen ENV-Werte, die existieren, sind Vite-spezifische Build-Flags (`MODE`, `BASE_URL`); sie werden in `.env.example` dokumentiert, falls sie genutzt werden, und ändern das Verhalten der Production-Auslieferung nicht.

Sollte sich das in Zukunft ändern (z. B. konfigurierbare API-URL), wird die Variante **„Runtime-Config via `/config.json`"** umgesetzt — kein Rebuild pro Umgebung. Diese Sektion ist dann zu erweitern.

## Container-Image

Multi-Stage-Build, beide Stages auf Alpine, um konsistent zum Backend zu bleiben.

### Image-Aufbau

* **Stage 1 (build):** `node:22-alpine`. Installiert Dependencies via `pnpm install --frozen-lockfile`, läuft Typecheck, Lint und Build (`pnpm run build` → `dist/`).
* **Stage 2 (runtime):** `nginx:1.27-alpine`. Erhält ausschließlich:
  * den Inhalt von `dist/` unter `/usr/share/nginx/html`,
  * die Datei `nginx.conf` unter `/etc/nginx/conf.d/default.conf`.

  Keine Quellen, keine Node-Runtime, keine Build-Caches.

### nginx-Konfiguration

* SPA-Fallback: `try_files $uri $uri/ /index.html;` für alle nicht-gefundenen Pfade.
* `gzip` (und optional `brotli`, falls Build-Image es bereitstellt) für `text/*`, `application/javascript`, `application/json`, `image/svg+xml`.
* Cache-Header:
  * `index.html`: `Cache-Control: no-cache` — der Browser muss neu validieren, sonst werden alte Bundle-Hashes ausgeliefert.
  * Hashed Assets unter `assets/` (Vite-Default): `Cache-Control: public, max-age=31536000, immutable`.
* Listen-Port: `8080`. Der Port ist > 1024 (kein `CAP_NET_BIND_SERVICE` nötig) und im Helm Chart referenziert.
* PID-File: der nginx-Compile-Default `/var/run/nginx.pid` wird übernommen. Die `pid`-Direktive ist eine Main-Context-Direktive und darf in `nginx.conf` (die als `/etc/nginx/conf.d/default.conf` aus dem `http`-Kontext eingebunden wird) **nicht** auftauchen — nginx würde sonst mit `"pid" directive is not allowed here` abbrechen. Das Verzeichnis `/var/run` wird vom Helm Chart als `emptyDir` gemountet, sodass der Default-Pfad mit `readOnlyRootFilesystem: true` kompatibel ist.
* Cache- und Temp-Pfade liegen unter `/var/cache/nginx` (`client_body_temp_path`, `proxy_temp_path`, `fastcgi_temp_path`, `uwsgi_temp_path`, `scgi_temp_path`). Auch `/var/cache/nginx` wird vom Helm Chart als `emptyDir` gemountet.
* Logs gehen auf `stdout`/`stderr` (`access_log /dev/stdout;`, `error_log /dev/stderr;`) — kein Schreibzugriff auf `/var/log`.
* Es gibt **kein** Reverse-Proxy zum Backend im nginx — die Origin-gleiche `/api/*`-Route übernimmt der Ingress (siehe [helm-chart.md](helm-chart.md)).
* Server-Header von nginx werden minimiert (`server_tokens off;`).

### User & Dateisystem

* Container läuft **vollständig** als non-root: das Frontend-Dockerfile setzt `USER nginx` (UID 101 aus dem `nginx:alpine`-Base-Image). Der nginx-Master-Prozess startet bereits als unprivilegierter User; es findet kein root → nginx-Wechsel beim Start statt.
* Voraussetzung dafür ist die in „nginx-Konfiguration" beschriebene Anpassung: PID-File-Default `/var/run/nginx.pid` (siehe dort), Cache-/Temp-Pfade unter `/var/cache/nginx`, Logs auf `stdout`/`stderr`, Listen-Port 8080.
* Das Helm Chart setzt zusätzlich `runAsNonRoot: true`, `runAsUser: 101`, `runAsGroup: 101` und `readOnlyRootFilesystem: true`. Notwendige Schreibpfade (`/var/cache/nginx`, `/var/run`) werden als `emptyDir`-Volumes bereitgestellt — siehe [helm-chart.md](helm-chart.md), Sektion „Pod-Sicherheit".

### Port

Der Container exponiert genau einen Port: `8080`. Das `EXPOSE` im Dockerfile dokumentiert den Wert.

### Healthcheck

Das Dockerfile enthält **keinen** `HEALTHCHECK`. Kubernetes prüft Verfügbarkeit über eine HTTP-GET-Probe auf die dedizierte statische Datei **`/healthz.txt`** (Inhalt: `ok`). Diese Datei wird im Frontend-Build (Stage 1) **nach** `pnpm run build` als `dist/healthz.txt` erzeugt und durch das Kopieren von `dist/` in die nginx-Stage automatisch ausgeliefert. Sie ist damit unter `/healthz.txt` als statische Ressource erreichbar.

Konkrete Probe-Konfiguration (alle drei Probes treffen `/healthz.txt`): siehe [helm-chart.md](helm-chart.md), Sektion „Probes".

### Image-Tags

Das Image wird in die **Forgejo Container Registry** gepusht und ist unter folgendem Pfad erreichbar:

```
git.k8s.risthaus.casa/risthauscasa/knusperkiste-frontend
```

Tagging erfolgt analog zum Backend (siehe [backend.md](backend.md), Sektion „Image-Tags"):
* `<sha>` immer,
* `<semver>` auf semver-Tags,
* `latest` nur auf `main`.

### Reproducibility

* `pnpm install --frozen-lockfile` ist in der Build-Stage Pflicht.
* Der Build ist deterministisch: Vite verwendet Content-Hashes für Asset-Dateinamen; bei gleichen Inputs entstehen gleiche Outputs.
* Das Image-SBOM wird vom Woodpecker-Workflow erzeugt (siehe [woodpecker-workflow.md](woodpecker-workflow.md)).

## Performance & Bundle-Budget

* Das initiale JavaScript-Bundle (Eintrittspfad `/`, gemessen \u00fcber alle synchron geladenen Chunks) hat eine harte Obergrenze von **200 kB gzip**.
* Die Pr\u00fcfung erfolgt mit **`size-limit`**. Konfiguration unter `frontend/.size-limit.json`, mit zwei Eintr\u00e4gen:
  * `dist/assets/index-*.js` (initial JS) \u2192 Limit `200 KB` gzip,
  * `dist/assets/index-*.css` (initial CSS) \u2192 Limit `40 KB` gzip.
* Im CI wird `pnpm size` als eigener Step nach dem Build ausgef\u00fchrt; eine \u00dcberschreitung **bricht den Build**.
* L\u00f6sungen bei \u00dcberschreitung sind in dieser Reihenfolge zu pr\u00fcfen: (1) gr\u00f6ssere Routen lazy laden via `React.lazy`/`Suspense`, (2) Module entfernen oder durch leichtere ersetzen, (3) Limit anheben \u2014 nur mit Begr\u00fcndung in dieser Datei.
* Eine \u00c4nderung des Limits in `.size-limit.json` ohne Update dieser Sektion ist regelwidrig.

## Tests

### Coverage-Scope

Coverage wird in `vitest.config.ts` mit **Line- und Branch-Schwelle ≥ 95 %** hart erzwungen. Aus der Coverage ausgeschlossen werden:

* `src/main.tsx` (Bootstrap-Entry, kein Logikgehalt),
* `src/api/generated.ts` (generiert),
* `src/test/**` (Test-Setup),
* `**/*.d.ts`,
* alle `*.config.{ts,js,cjs,mjs}` und `vite.config.ts` / `vitest.config.ts` / `tailwind.config.ts` / `postcss.config.js` / `eslint.config.js`,
* `e2e/**` (E2E-Tests laufen nicht unter Vitest).

Alles andere unter `src/` zählt — Komponenten, Hooks, Utility-Module, der `openapi-fetch`-Wrapper, der Error-Mapper, die Strings-Mapper.

### Untested Code

Wenn ein Codepfad ausnahmsweise nicht testbar ist, ist er mit einem Kommentar `// untested(<reason>): <details>` zu markieren plus passendem Coverage-Pragma (`/* v8 ignore next */`). Eine Begründung ist Pflicht. Das gilt 1:1 wie im Backend-Doc.

### Test-Typen

* **Unit-Tests** für Utilities, Mapper, Hooks (mit `@testing-library/react`-Renderer für Hook-Tests).
* **Component-Tests** mit `@testing-library/react` + `@testing-library/user-event`. Interaktion erfolgt über Rolle/Label (`getByRole('button', { name: /speichern/i })`), nicht über Test-IDs, sofern die Rolle/Label eindeutig ist.
* **MSW-Mocks** spiegeln das Backend-API typisiert. Mock-Handler nutzen die generierten OpenAPI-Typen, damit Schema-Drift sofort sichtbar wird.
* **E2E-Tests** mit Playwright. Pro User-Flow läuft ein Smoke-Test gegen alle drei Viewport-Profile (Mobile / Tablet / Desktop, siehe „Responsive Design → Responsive Tests"):
  * Liste laden, blättern, sortieren, filtern.
  * Rezept anlegen, in der Liste sehen.
  * Rezept bearbeiten, Änderung in der Detailansicht sehen.
  * Rezept löschen, aus Liste verschwunden.
  * Theme-Toggle: light → dark → system, kein Flash beim Reload.
  E2E läuft gegen das gebaute nginx-Image und ein Backend, das via Testcontainers eine MariaDB hochzieht.

### Verbindung zu normativen Aussagen

Jede normative Aussage dieser Datei (Pagination-Defaults, URL-State, Validierungs-Wertebereiche, Theme-Persistenz, Fehler-Mapping pro Problem-Typ, A11y-Properties, Touch-Target-Größen, Layout-Verzweigungen je Breakpoint, Cache-Header) muss durch mindestens einen Test abgedeckt sein. Tests, die eine Regel aus dieser Datei prüfen, referenzieren sie im Testnamen oder Kommentar (z. B. `web-frontend.md §Forms: temperatureCelsius 30–250`, `web-frontend.md §Responsive: Filter-Sheet auf Mobile`).

## Verbindung zu globalen Coding-Regeln

Diese Datei ist normativ. Die globalen Regeln aus [../../AGENTS.md](../../AGENTS.md) gelten zusätzlich. Konkret heißt das für das Frontend:

* **Sprache.** Quellcode, Bezeichner, Kommentare, JSDoc, Commit-Messages, Dateinamen sind **englisch**. End-User-sichtbare Texte (alle UI-Strings, Fehler-Anzeigen, Toasts, ARIA-Labels) sind **deutsch** und leben ausschließlich in `src/strings/`. URL-Pfade in der SPA sind **deutsch**, weil sie benutzersichtbar sind. API-Pfade (`/api/v1/...`) bleiben englisch.
* **Tests pro Codepfad.** Jeder produktive Codepfad hat einen Unit- oder Component-Test. Reine Layout-Komponenten ohne Logik werden mindestens auf Render-Stabilität, A11y-Rolle und sichtbare Strings getestet.
* **Coverage.** Line- und Branch-Coverage ≥ 95 %, hart erzwungen über `vitest run --coverage`.
* **Untested Code** ist mit `// untested(<reason>): <details>` und passendem Pragma zu markieren.
* **Nachfragen statt raten.** Punkte aus „Offene Fragen" dürfen Agents nicht eigenmächtig entscheiden.

## Offene Fragen

Die folgenden Punkte sind bewusst noch nicht entschieden. Agents d\u00fcrfen sie **nicht** stillschweigend in Code festklopfen; sie sind beim Nutzer zu kl\u00e4ren, bevor implementiert wird, und das Ergebnis ist in dieser Datei zu dokumentieren.

* **PWA / Offline (out-of-scope im MVP).** Im Heimnetz mit immer verf\u00fcgbarem Backend kein klarer Bedarf. Falls sp\u00e4ter eingef\u00fchrt: Service-Worker-Strategie, Cache-Invalidation gegen das Backend-OpenAPI, Update-Prompts und Manifest hier beschreiben.
* **Bilder/Uploads (out-of-scope im MVP).** H\u00e4ngt am gleichnamigen offenen Punkt im Backend-Doc. Wenn das Feature kommt, beide Docs gemeinsam aktualisieren: Drag&Drop, Vorschau, Cropping, Gr\u00f6ssenlimit-Anzeige.

## Hinweis: OpenAPI-Endpoint-Pfad

Diese Spec verwendet den Begriff `GET /openapi.json` als Quelle der Wahrheit f\u00fcr die OpenAPI-Spezifikation. Das aktuelle Backend (Stand: erste Iteration) liefert das Dokument unter **`GET /docs/json`** (Default des `@fastify/swagger-ui`-Plugins). Der CI-Workflow muss entsprechend `curl http://backend:3000/docs/json > frontend/openapi.json` ausf\u00fchren \u2014 oder das Backend-Doc verlangt sp\u00e4ter explizit `/openapi.json`. Die Frontend-Datei `frontend/openapi.json` und der davon abgeleitete `src/api/generated.ts` werden in beiden F\u00e4llen identisch erzeugt.
