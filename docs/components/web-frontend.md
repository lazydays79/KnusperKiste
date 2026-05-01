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
* Die Programm- und Fach-Enum-Werte (`AIRFRY`, `OBEN`, …) sind in JSON/Code stabil; ihre **Anzeige** im UI erfolgt über einen Mapper unter `src/strings/enums.ts`, der jedem Enum-Wert ein deutsches Label zuordnet (z. B. `AIRFRY → 'Heißluft'`, `OBEN → 'Oben'`). Die Mapper sind exhaustiv getestet.
* Eine ESLint-Regel (`no-restricted-syntax` o. ä.) verbietet deutsche Umlaute und längere String-Literale in `.tsx`-Dateien außerhalb von `src/strings/`. Verstöße brechen den Lint-Build.
* Datums- und Zahlenformate werden über `Intl.DateTimeFormat` / `Intl.NumberFormat` mit fester Locale `de-DE` formatiert. Zeiten aus dem Backend (UTC) werden in der Anzeige in lokale Zeit konvertiert; Eingabefelder erwarten keine Zeitangaben (`lastChanged` ist read-only).

## Styling

* **Tailwind CSS** als einzige Styling-Schicht. Keine zusätzlichen CSS-in-JS-Lösungen.
* Konfiguration in `tailwind.config.ts`. Theme-Tokens (Farben, Spacing, Radien) werden zentral dort definiert; einzelne Komponenten verwenden **keine** Magic-Number-Werte (`mt-[13px]` o. ä.) — nur Theme-Werte.
* **Dark Mode** über `darkMode: 'class'`. Die Klasse `dark` wird auf `<html>` gesetzt; Logik siehe nächste Sektion.
* Eigene UI-Primitives leben unter `src/components/ui/`. Sie kapseln Tailwind-Klassen und stellen typisierte Props bereit. Composition über Props, kein Variants-Lib (`class-variance-authority` o. ä.) als verpflichtender Standard — falls eingeführt, hier dokumentieren.
* Klassen-Reihenfolge wird durch `prettier-plugin-tailwindcss` automatisch normalisiert.
* **A11y** ist Pflicht: alle interaktiven Elemente sind tastaturbedienbar, haben sichtbaren Fokus-Stil, und Form-Felder sind mit `<label>`-Elementen verbunden. `eslint-plugin-jsx-a11y` ist im Lint-Ruleset aktiv.

### Dark-Mode-Verhalten

* Persistenz: `localStorage`-Schlüssel `kk-theme` mit Werten `'light' | 'dark' | 'system'`. Default beim ersten Besuch: `'system'`.
* `'system'` folgt `window.matchMedia('(prefers-color-scheme: dark)')` und reagiert live auf System-Wechsel.
* In `index.html` läuft ein **inline Bootstrap-Skript** (synchron, vor dem React-Bundle), das den initialen Theme-Wert aus `localStorage` liest und die `dark`-Klasse setzt. Damit gibt es **keinen Flash of Wrong Theme** beim Reload.
* Der Dark-Mode-Toggle in der UI schaltet zwischen `'light'`, `'dark'` und `'system'`; der gewählte Wert wird in `localStorage` geschrieben und sofort angewandt.

## API-Anbindung

* **Origin:** Frontend und Backend laufen unter derselben Origin, das Routing erfolgt über den Ingress (`/api/*` → Backend, alles andere → Frontend-Container, siehe [helm-chart.md](helm-chart.md)).
* **Basis-URL:** Das Frontend ruft **immer** relative Pfade unter `/api/v1` auf. Es gibt **keine** Build-Zeit- und keine Runtime-Konfiguration der API-URL.
* **Dev-Server:** `vite.config.ts` definiert einen Proxy `'/api' → 'http://localhost:3000'` (oder `KK_PORT` aus dem Backend-Doc), damit lokale Entwicklung ohne CORS funktioniert.
* **Auth:** keine — der Heimnetz-Betrieb ist anonym, der Browser sendet keine `Authorization`-Header.
* **Fehler-Mapping:** Alle Fehlerantworten des Backends sind `application/problem+json` nach RFC 9457 (siehe Backend-Doc, Sektion „Fehler-Payload-Format"). Ein zentraler Mapper unter `src/lib/errors.ts` übersetzt das `type`-Feld (englischer URI-Slug, stabil) in die UI-Behandlung:
  * `validation-failed` → Inline-Feldfehler im Formular auf Basis von `errors[].path`. Falls kein Mapping greift, wird `detail` als globale Fehlermeldung gezeigt.
  * `recipe-not-found` → Routing auf eine 404-Seite mit der Meldung aus `strings`.
  * `database-unavailable` → globaler Banner („Backend gerade nicht erreichbar") mit Retry-Hinweis. Die mutierende Aktion bleibt fehlgeschlagen; React Query versucht **keine** automatischen Retries auf 5xx (siehe „Server-State").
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
* Listen-Port: `8080` (non-root-fähig). Der Port ist im Helm Chart referenziert.
* Es gibt **kein** Reverse-Proxy zum Backend im nginx — die Origin-gleiche `/api/*`-Route übernimmt der Ingress (siehe [helm-chart.md](helm-chart.md)).
* Server-Header von nginx werden minimiert (`server_tokens off;`).

### User & Dateisystem

* Container läuft als **non-root**. Im `nginx:alpine`-Image wird der vorhandene `nginx`-User genutzt; dazu wird die nginx-Config angepasst, sodass weder PID-File noch Logs auf privilegierte Pfade zugreifen.
* Read-only-Root-Filesystem ist Ziel; `emptyDir`-Volumes für `/var/cache/nginx` und `/var/run` werden im Helm Chart bereitgestellt.

### Port

Der Container exponiert genau einen Port: `8080`. Das `EXPOSE` im Dockerfile dokumentiert den Wert.

### Healthcheck

Das Dockerfile enthält **keinen** `HEALTHCHECK`. Kubernetes prüft Verfügbarkeit über eine HTTP-GET-Probe auf `/` bzw. eine dedizierte statische Datei `/healthz.txt`, die im Build erzeugt wird (Inhalt: `ok`). Details zur Probe-Konfiguration im Helm Chart.

### Image-Tags

Tagging erfolgt analog zum Backend (siehe [backend.md](backend.md), Sektion „Image-Tags"):
* `<sha>` immer,
* `<semver>` auf semver-Tags,
* `latest` nur auf `main`.

### Reproducibility

* `pnpm install --frozen-lockfile` ist in der Build-Stage Pflicht.
* Der Build ist deterministisch: Vite verwendet Content-Hashes für Asset-Dateinamen; bei gleichen Inputs entstehen gleiche Outputs.
* Das Image-SBOM wird vom Woodpecker-Workflow erzeugt (siehe [woodpecker-workflow.md](woodpecker-workflow.md)).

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
* **E2E-Tests** mit Playwright. Mindestens ein Smoke-Test pro User-Flow:
  * Liste laden, blättern, sortieren, filtern.
  * Rezept anlegen, in der Liste sehen.
  * Rezept bearbeiten, Änderung in der Detailansicht sehen.
  * Rezept löschen, aus Liste verschwunden.
  * Theme-Toggle: light → dark → system, kein Flash beim Reload.
  E2E läuft gegen das gebaute nginx-Image und ein Backend, das via Testcontainers eine MariaDB hochzieht.

### Verbindung zu normativen Aussagen

Jede normative Aussage dieser Datei (Pagination-Defaults, URL-State, Validierungs-Wertebereiche, Theme-Persistenz, Fehler-Mapping pro Problem-Typ, A11y-Properties, Cache-Header) muss durch mindestens einen Test abgedeckt sein. Tests, die eine Regel aus dieser Datei prüfen, referenzieren sie im Testnamen oder Kommentar (z. B. `web-frontend.md §Forms: temperatureCelsius 30–250`).

## Verbindung zu globalen Coding-Regeln

Diese Datei ist normativ. Die globalen Regeln aus [../../AGENTS.md](../../AGENTS.md) gelten zusätzlich. Konkret heißt das für das Frontend:

* **Sprache.** Quellcode, Bezeichner, Kommentare, JSDoc, Commit-Messages, Dateinamen sind **englisch**. End-User-sichtbare Texte (alle UI-Strings, Fehler-Anzeigen, Toasts, ARIA-Labels) sind **deutsch** und leben ausschließlich in `src/strings/`. URL-Pfade in der SPA sind **deutsch**, weil sie benutzersichtbar sind. API-Pfade (`/api/v1/...`) bleiben englisch.
* **Tests pro Codepfad.** Jeder produktive Codepfad hat einen Unit- oder Component-Test. Reine Layout-Komponenten ohne Logik werden mindestens auf Render-Stabilität, A11y-Rolle und sichtbare Strings getestet.
* **Coverage.** Line- und Branch-Coverage ≥ 95 %, hart erzwungen über `vitest run --coverage`.
* **Untested Code** ist mit `// untested(<reason>): <details>` und passendem Pragma zu markieren.
* **Nachfragen statt raten.** Punkte aus „Offene Fragen" dürfen Agents nicht eigenmächtig entscheiden.

## Offene Fragen

Die folgenden Punkte sind bewusst noch nicht entschieden. Agents dürfen sie **nicht** stillschweigend in Code festklopfen; sie sind beim Nutzer zu klären, bevor implementiert wird, und das Ergebnis ist in dieser Datei zu dokumentieren.

* **Visuelles Design-System.** Konkrete Farb-Palette, Typografie und Spacing-Skala sind nicht festgelegt. Vor dem ersten ernsthaften UI-Schritt klären — sonst wird das Theme später teuer umgebaut.
* **Variants-Lib für Primitives.** Ob `class-variance-authority` o. Ä. eingeführt wird, ist offen. Default bis zur Klärung: nein, einfache Props.
* **Toast-/Notification-Lösung.** Eigene minimale Implementierung oder bestehende Lib (z. B. `sonner`)? Aktuell offen.
* **Icon-Set.** Lucide, Heroicons, eigene SVGs? Offen.
* **Fehler-Anzeige für `database-unavailable`.** Banner-Position und Wording sind festzulegen, sobald ein Design-System steht. Aktuell genügt eine textuelle Hinweisleiste oben.
* **PWA / Offline.** Nicht im MVP. Falls später eingeführt, sind Service-Worker-Strategie, Cache-Invalidation gegen das Backend-OpenAPI und Update-Prompts hier zu beschreiben.
* **Bilder/Uploads.** Sobald das Feature im Backend kommt (siehe Backend-Doc, „Offene Fragen"), folgen UI-Entscheidungen: Drag&Drop, Vorschau, Cropping, Größenlimit-Anzeige.
* **Bundle-Budget.** Eine harte Bundle-Größen-Schwelle im CI ist sinnvoll, aber noch nicht festgelegt. Vorschlag bei Implementierung: initiale JS ≤ 200 kB gzip.
