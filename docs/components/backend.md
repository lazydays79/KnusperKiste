# Backend

Diese Datei beschreibt das Backend von Knusperkiste. Sie ist normativ — Agents
müssen sich an die hier dokumentierten Festlegungen halten und diese Datei beim
Treffen neuer Entscheidungen aktualisieren.

## Zweck und Verantwortlichkeiten

Das Backend verwaltet die Rezepte für die Heißluftfritteuse. 

## Technologie-Stack

* Sprache: **TypeScript 5.x** mit `strict: true`
* Laufzeitumgebung: **Node.js 22 LTS**
* Paketmanager: **pnpm** (Lockfile `pnpm-lock.yaml` ist im Repo zu committen)
* Web-Framework: **Fastify 5**
* Validation / Schema: **TypeBox** (gemeinsame Quelle für JSON-Schema und TS-Typen, in Fastify als Schema registriert)
* DB-Treiber / Query-Builder: **Drizzle ORM** mit `mysql2`
* Migrations: **drizzle-kit**, versionierte Migrations werden beim Container-Start angewendet (siehe Sektion „Migrations")
* Logging: **Pino** (Fastify-Default, JSON-strukturiert)
* OpenTelemetry: **`@opentelemetry/auto-instrumentations-node`** mit OTLP-Exporter
* ENV-Validation: **`env-schema`** (TypeBox-kompatibel), Backend scheitert beim Start bei Fehlkonfiguration
* Build-Tool: **`tsc`** (`tsc -p tsconfig.build.json`, kein Bundler)
* Testrunner: **Vitest**
* Coverage-Tool: **`@vitest/coverage-v8`**, Schwelle ≥95 % Line und Branch wird in `vitest.config.ts` als `coverage.thresholds` hart erzwungen — `vitest run --coverage` schlägt sonst fehl
* Integrationstests: Fastify `app.inject()` für HTTP-Layer, **Testcontainers** (`@testcontainers/mariadb`) für eine echte MariaDB im CI
* Linter: **ESLint 9** (Flat Config) mit `@typescript-eslint`
* Formatter: **Prettier**
* Typecheck: **`tsc --noEmit`** (separater CI-Schritt)

## Befehle

| Aufgabe | Befehl |
|---|---|
| Install | `pnpm install --frozen-lockfile` |
| Build | `pnpm run build` |
| Test | `pnpm test` |
| Test mit Coverage | `pnpm test:coverage` |
| Lint | `pnpm lint` |
| Typecheck | `pnpm typecheck` |
| Lokaler Start (Watch) | `pnpm dev` |
| Migration generieren | `pnpm db:generate` |
| Migration anwenden | `pnpm db:migrate` |

Die konkreten npm-Skripte werden beim Anlegen der Komponente in `backend/package.json` definiert und müssen mit dieser Tabelle übereinstimmen.

## Pfad im Repo

Der Code für das Backend liegt im Repository im Verzeichnis `backend/`. 

## Persistenz

Die Rezepte werden in einer **MariaDB** gespeichert. Zugangsdaten (Username, Passwort, Host, Port, Datenbankname) bzw. eine vollständige Connection-URL werden über Environment-Variablen bereitgestellt (Konkretisierung der ENV-Namen siehe Sektion „Konfiguration & Secrets").

* **Charset / Collation:** Tabellen werden mit `utf8mb4` und Collation `utf8mb4_unicode_ci` angelegt. Diese Wahl ist Pflicht — Umlaute in Rezeptnamen und Zusatzangaben müssen verlustfrei gespeichert und case-insensitiv durchsuchbar sein.
* **Connection Pool:** Größe und Timeouts werden über ENV konfiguriert. Defaults werden bei der Implementierung festgelegt und in dieser Datei nachgetragen.

### Entity Beschreibung

Ein Rezept besteht aus folgenden Teilen:

1. **id** — Primärschlüssel, `BIGINT UNSIGNED AUTO_INCREMENT`.
2. **lastChanged** — Zeitstempel mit dem Zeitpunkt, wann das Entity angelegt oder zuletzt bearbeitet wurde. Wird vom Backend bei jedem `INSERT` / `UPDATE` automatisch gesetzt.
3. **Rezeptname** — Text, Länge nach Trim 1–200 Zeichen. Ein leerer oder nur aus Whitespace bestehender Name ist ungültig.
4. **Programm** — Enum mit den möglichen Werten `AIRFRY`, `ROAST`, `BAKE`, `GRILL`, `REHEAT`, `DRY` oder `PROOF`.
5. **Fach** — Enum mit den möglichen Werten `OBEN`, `UNTEN` oder `EGAL`.
6. **Temperatur in °Celsius** — Integer, Wertebereich 30–250.
7. **Dauer in Minuten** — Integer, Wertebereich 5–999. Der weite Bereich ist Absicht und deckt langlaufende Programme wie `DRY` und Niedrigtemperatur-Garen ab.
8. **Zusätzliche Angaben** — Text, Länge bis 4096 Zeichen.

Alle Felder außer „Zusätzliche Angaben" sind Pflichtfelder. Es gibt keine Eindeutigkeitsbedingung auf dem Rezeptnamen — gleiche Namen sind erlaubt.

### Migrations

Schemaänderungen werden ausschließlich über **drizzle-kit** verwaltet:

* Schema-Definitionen liegen unter `backend/src/db/schema/`.
* `pnpm db:generate` erzeugt versionierte SQL-Migrations unter `backend/drizzle/`. Diese Migrations sind Teil des Repositories und werden im Code-Review mitgeprüft.
* Beim Start des Backend-Containers werden alle ausstehenden Migrations automatisch angewendet, **bevor** der HTTP-Server Anfragen annimmt. Drizzle führt Buch in der Tabelle `__drizzle_migrations`.
* Schlägt eine Migration fehl, beendet sich der Container mit Exit-Code ≠ 0. Kubernetes startet ihn neu; dieselbe Migration wird beim nächsten Versuch erneut probiert. Eine teilweise angewandte Migration darf nicht zu einem stillen Weiterstart führen.

### Verhalten bei Nichterreichbarkeit der Datenbank

#### Beim Start

Ist die Datenbank beim Container-Start nicht erreichbar, beendet sich das Backend **nicht sofort**. Es wartet in einer Retry-Schleife mit **Exponential Backoff**, beginnend bei 1 s und gedeckelt bei 60 s zwischen den Versuchen. Es gibt kein hartes Limit der Versuchsanzahl — der Container bleibt im Startup-Zustand, bis die DB erreichbar ist.

#### Im laufenden Betrieb

Geht die Verbindung im Betrieb verloren, gilt:

* Der Prozess crasht nicht. Reconnects werden mit derselben Backoff-Strategie versucht (1 s, 2 s, 4 s, …, max. 60 s).
* Eingehende HTTP-Anfragen, die DB-Zugriff benötigen, werden mit **`503 Service Unavailable`** beantwortet. Der Response trägt einen `Retry-After`-Header in Sekunden, der dem aktuellen Backoff-Intervall entspricht.
* Anfragen ohne DB-Zugriff (z. B. Liveness-Probe) bleiben unbeeinträchtigt.

#### Kubernetes-Probes

* **Liveness-Probe** bleibt grün, solange der Prozess läuft und sein HTTP-Server antwortet. Eine fehlende DB-Verbindung führt **nicht** zu einem Pod-Restart — sonst entstehen Restart-Schleifen, die die DB-Erholung nicht beschleunigen.
* **Readiness-Probe** wird auf **NOT READY** gesetzt, sobald die DB nicht erreichbar ist. Damit nimmt Kubernetes den Pod aus den Service-Endpoints; sobald die DB wieder antwortet, wird der Pod automatisch wieder eingeschwenkt.
* Konkrete Endpunkt-Pfade werden in der API-Sektion festgelegt.

## API

Die API soll als REST Schnittstelle angelegt werden, über den JSON Entities ausgetauscht werden.

* Die Versionierung ist Teil des Pfads.
* Es werden CRUD Operationen angeboten
* Es gibt Operationen für Suche inklusive Pagination und Filtern

## Konfiguration & Secrets

Die Konfiguration erfolgt komplett über Environment Variablen, die später über das Helm Chart gesetzt werden.

## Sicherheit & Auth

Die Applikation wird komplett zu Hause im privaten Netzwerk betrieben und ist nicht über das Internet erreichbar. Eine Userverwaltung und Authentifizierung ist nicht nötig.

## Logging

In Logs dürfen keine Secrets stehen. Ansonsten soll jeder Zugriff geloggt werden, der Payload aber nur im Fehlerfall.

## Observability

Metriken, Logs und Traces sollen über OpenTelemetry verfügbar sein.

## Laufzeit

Die Applikation wird in einem Container laufen. Ein Dockerfile ist zu erzeugen.