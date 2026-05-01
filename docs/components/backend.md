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

Die API ist eine **REST-Schnittstelle** über JSON. Sämtliche Schemata (Request, Response, Fehler) werden mit **TypeBox** definiert und in Fastify als JSON-Schema registriert. Das `OpenAPI`-Dokument wird daraus generiert (siehe Sektion „OpenAPI").

### Konventionen

* **Pfad-Präfix:** Alle fachlichen Endpunkte liegen unter `/api/v1`. Die Versionierung ist Teil des Pfads. Bricht ein zukünftiges Schema die Kompatibilität, wird `/api/v2` zusätzlich eingeführt.
* **Property-Namen in JSON:** `camelCase` (z. B. `lastChanged`, `additionalNotes`). Innerhalb der Datenbank dürfen Spaltennamen abweichen, das Mapping erfolgt im Repository-Layer.
* **Enum-Werte in JSON:** Großbuchstaben, identisch zur Persistenz (`AIRFRY`, `ROAST`, `BAKE`, `GRILL`, `REHEAT`, `DRY`, `PROOF`, `OBEN`, `UNTEN`, `EGAL`).
* **Datums-/Zeit-Format:** ISO 8601 in **UTC** mit Suffix `Z`, z. B. `2026-05-01T12:34:56.789Z`. Lokalzeit-Umrechnung ist Aufgabe des Frontends.
* **Content-Type:** `application/json; charset=utf-8` für Erfolgsantworten, `application/problem+json; charset=utf-8` für Fehlerantworten (siehe „Fehler-Payload-Format").
* **HTTP-Methoden:** `GET` für Lesen, `POST` für Erzeugen, `PUT` für Vollersetzen, `DELETE` für Löschen. Es gibt **kein** `PATCH` — Teilupdates werden bewusst nicht angeboten, um Validation und Audit zu vereinfachen.

### Rezept-Repräsentation

Jede Antwort, die ein Rezept enthält, hat folgende Form:

```json
{
  "id": 42,
  "lastChanged": "2026-05-01T12:34:56.789Z",
  "name": "Pommes",
  "program": "AIRFRY",
  "fach": "UNTEN",
  "temperatureCelsius": 200,
  "durationMinutes": 18,
  "additionalNotes": "Halbzeit schütteln"
}
```

Beim `POST` und `PUT` werden `id` und `lastChanged` vom Backend gesetzt; vom Client gesendete Werte für diese Felder werden ignoriert. `additionalNotes` ist optional; alle anderen Felder sind Pflicht.

### Endpunkte

| Methode | Pfad | Zweck | Erfolgsstatus |
|---|---|---|---|
| `GET` | `/api/v1/recipes` | Liste mit Pagination, Sortierung, Filtern | `200 OK` |
| `POST` | `/api/v1/recipes` | Neues Rezept anlegen | `201 Created` mit `Location`-Header |
| `GET` | `/api/v1/recipes/{id}` | Einzelnes Rezept | `200 OK` |
| `PUT` | `/api/v1/recipes/{id}` | Rezept vollständig ersetzen | `200 OK` |
| `DELETE` | `/api/v1/recipes/{id}` | Rezept löschen | `204 No Content` |

### Listen-Endpunkt: Query-Parameter

| Parameter | Typ | Default | Beschreibung |
|---|---|---|---|
| `page` | Integer ≥ 1 | `1` | 1-basierte Seitennummer |
| `pageSize` | Integer 1–100 | `20` | Anzahl Einträge pro Seite |
| `sortBy` | `name` \| `lastChanged` | `lastChanged` | Sortierfeld |
| `order` | `asc` \| `desc` | `desc` | Sortierrichtung |
| `q` | Text, max. 200 Zeichen | — | Volltextsuche, case-insensitiv, Substring-Match auf `name` und `additionalNotes` |
| `program` | Enum | — | Filter auf Programm |
| `durationMin` | Integer 5–999 | — | Untergrenze Dauer (inklusive) |
| `durationMax` | Integer 5–999 | — | Obergrenze Dauer (inklusive) |

Mehrere Filter werden mit `AND` verknüpft. Antwortformat:

```json
{
  "items": [ /* Rezepte */ ],
  "page": 1,
  "pageSize": 20,
  "total": 137
}
```

`total` zählt alle Treffer der angewendeten Filter, nicht nur die Treffer auf der aktuellen Seite. Die Sortierung muss deterministisch sein; bei Gleichstand im primären Sortierfeld wird sekundär nach `id desc` sortiert.

### Validation

Eingaben werden gegen das TypeBox-Schema geprüft, bevor Geschäftslogik läuft. Verstöße führen zu `400 Bad Request` im RFC-9457-Format mit feldspezifischen Details.

* `name`: 1–200 Zeichen nach Trim. Reine Whitespace-Eingabe ist ungültig.
* `program`, `fach`: Wert muss exakt einem Enum-Eintrag entsprechen (Großbuchstaben).
* `temperatureCelsius`: Integer, 30–250.
* `durationMinutes`: Integer, 5–999.
* `additionalNotes`: optional, 0–4096 Zeichen.

Unbekannte Properties im Request-Body führen zu `400 Bad Request` (`additionalProperties: false` im Schema).

### Fehler-Payload-Format

Fehlerantworten folgen **RFC 9457 (Problem Details for HTTP APIs)** und werden mit Content-Type `application/problem+json` ausgeliefert. Die Felder `title` (kurze Bezeichnung) und `detail` (End-User-Text) sind **deutsch**, das Feld `type` (URI-Slug) ist **englisch** und stabil — es eignet sich als Test-Anker und wird nicht lokalisiert.

```json
{
  "type": "https://knusperkiste.local/problems/validation-failed",
  "title": "Eingabe ungültig",
  "status": 400,
  "detail": "Die Temperatur muss zwischen 30 und 250 °C liegen.",
  "instance": "/api/v1/recipes",
  "errors": [
    { "path": "/temperatureCelsius", "message": "Wert 280 liegt außerhalb des erlaubten Bereichs 30–250." }
  ]
}
```

Definierte Problem-Typen:

| `type` (URI-Slug) | HTTP-Status | Bedeutung |
|---|---|---|
| `validation-failed` | `400` | Eingabe verstößt gegen Schema oder Wertebereich |
| `recipe-not-found` | `404` | Rezept mit angegebener `id` existiert nicht |
| `method-not-allowed` | `405` | HTTP-Methode auf existierender Route nicht erlaubt |
| `unsupported-media-type` | `415` | Request hat falschen Content-Type |
| `payload-too-large` | `413` | Body überschreitet Größenlimit |
| `database-unavailable` | `503` | Datenbank nicht erreichbar (siehe Persistenz-Sektion); zusätzlich `Retry-After`-Header |
| `internal-error` | `500` | Unerwarteter Fehler; `detail` darf keine internen Details preisgeben |

Weitere Problem-Typen werden bei Bedarf hier ergänzt.

### Health-Endpoints

Die Probes liegen außerhalb des `/api/v1`-Präfix, weil sie nicht versioniert werden:

* `GET /livez` — gibt `200 OK` mit Body `{"status":"alive"}` zurück, solange der Prozess läuft. Hängt **nicht** von der DB ab.
* `GET /readyz` — gibt `200 OK` mit Body `{"status":"ready"}`, sobald Migrations durchgelaufen sind und die DB erreichbar ist. Andernfalls `503 Service Unavailable` mit Problem-Details `database-unavailable` und `Retry-After`-Header.

Beide Endpunkte werden nicht im Access-Log protokolliert, um Logvolumen niedrig zu halten.

### OpenAPI

Aus den Fastify-Schemata wird automatisch ein OpenAPI-3.1-Dokument generiert:

* `GET /openapi.json` — maschinenlesbares Dokument.
* `GET /docs` — interaktive Swagger-UI.

Beide Endpunkte sind in jeder Umgebung erreichbar (Heimnetz-Betrieb, keine Auth). Bei zukünftigem Internet-Betrieb müssen sie hinter Auth gestellt werden.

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