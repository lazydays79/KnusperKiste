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
* Integrationstests: Fastify `app.inject()` für HTTP-Layer; für die DB werden zwei Modi unterstützt — siehe Sektion „Integrationstests"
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
* **Connection Pool:** Größe und Timeouts werden über ENV konfiguriert (siehe „Konfiguration & Secrets"; Defaults: Min 1, Max 10, Connect 10 s, Idle 30 s).

### Entity Beschreibung

Die kanonischen Feldnamen sind identisch mit den JSON-Properties der API (siehe „Rezept-Repräsentation" in der API-Sektion). Datenbankspalten verwenden dieselben Namen in `snake_case` ohne Bedeutungsverschiebung; das Mapping `camelCase ↔ snake_case` erfolgt im Repository-Layer.

| Feld (API / Code) | DB-Spalte | Typ | Pflicht | Wertebereich / Beschreibung |
|---|---|---|---|---|
| `id` | `id` | `BIGINT UNSIGNED AUTO_INCREMENT` | vom Backend gesetzt | Primärschlüssel |
| `lastChanged` | `last_changed` | `DATETIME(3)` (UTC) | vom Backend gesetzt | Zeitpunkt des letzten `INSERT`/`UPDATE`, vom Backend automatisch geschrieben, in der API als ISO-8601-UTC ausgeliefert |
| `name` | `name` | `VARCHAR(200)` | ja | Rezeptname; Länge **nach Trim** 1–200 Zeichen, reines Whitespace ist ungültig |
| `program` | `program` | `ENUM` | ja | Werte: `AIRFRY`, `ROAST`, `BAKE`, `GRILL`, `REHEAT`, `DRY`, `PROOF` |
| `fach` | `fach` | `ENUM` | ja | Werte: `OBEN`, `UNTEN`, `EGAL` |
| `temperatureCelsius` | `temperature_celsius` | `SMALLINT UNSIGNED` | ja | 30–250 |
| `durationMinutes` | `duration_minutes` | `SMALLINT UNSIGNED` | ja | 5–999 — der weite Bereich ist Absicht und deckt langlaufende Programme wie `DRY` und Niedrigtemperatur-Garen ab |
| `additionalNotes` | `additional_notes` | `VARCHAR(4096)` | nein | Freitext, 0–4096 Zeichen |

Es gibt keine Eindeutigkeitsbedingung auf `name` — gleiche Namen sind erlaubt.

### Migrations

Schemaänderungen werden ausschließlich über **drizzle-kit** verwaltet:

* Schema-Definitionen liegen unter `backend/src/db/schema/`.
* `pnpm db:generate` erzeugt versionierte SQL-Migrations unter `backend/drizzle/`. Diese Migrations sind Teil des Repositories und werden im Code-Review mitgeprüft.
* Beim Start des Backend-Containers werden alle ausstehenden Migrations automatisch angewendet, **bevor** der HTTP-Server Anfragen annimmt. Drizzle führt Buch in der Tabelle `__drizzle_migrations`.
* Schlägt eine Migration fehl, beendet sich der Container mit Exit-Code ≠ 0. Kubernetes startet ihn neu; dieselbe Migration wird beim nächsten Versuch erneut probiert. Eine teilweise angewandte Migration darf nicht zu einem stillen Weiterstart führen.
* Das Backend ist auf **Single-Replica-Betrieb** ausgelegt und implementiert **keinen** eigenen Migration-Lock (z. B. via `GET_LOCK`). Parallele Migrations-Versuche aus mehreren Pods sind nicht definiert und können Race-Conditions auf `__drizzle_migrations` erzeugen. Im Cluster-Betrieb stellt das Helm Chart diese Garantie sicher (`replicaCount=1` als harte Schranke und `strategy: Recreate`, siehe [helm-chart.md](helm-chart.md), Sektion „Migrations" und „Update-Strategien"). Wer das Backend ohne dieses Chart deployt, muss die Single-Replica-Eigenschaft selbst sicherstellen.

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

## Integrationstests

Der Repository-Layer wird gegen eine **echte MariaDB** integrationsgetestet (CRUD, Pagination, Sortier-Tiebreak, Filter-Kombinationen, Umlaut-Roundtrip in `utf8mb4`). Dafür unterstützt die Test-Suite zwei Modi und wählt automatisch nach Vorhandensein der Environment-Variablen:

| Modus | Auslöser | Wo benutzt |
|---|---|---|
| **Externe DB** | `KK_DB_HOST` ist gesetzt — die Tests verbinden sich direkt gegen die so beschriebene Instanz und nutzen `KK_DB_PORT`, `KK_DB_NAME`, `KK_DB_USER`, `KK_DB_PASSWORD`. | CI: Woodpecker stellt einen `mariadb:11`-Service-Container im `lint`-Workflow bereit (siehe [woodpecker-workflow.md](woodpecker-workflow.md), Sektion „Tooling-Versionen"). Der `backend-test-coverage`-Step wartet vor dem Test-Aufruf auf `mariadb -e 'SELECT 1'` und ruft erst dann `pnpm test:coverage`. |
| **Testcontainers** | `KK_DB_HOST` ist *nicht* gesetzt — die Tests starten via `@testcontainers/mariadb` einen frischen `mariadb:11.4`-Container. Erfordert einen Docker-Daemon auf dem Host. | Lokaler Entwicklungsrechner. |

Beide Modi teilen denselben Test-Body und führen identisch dieselben 12 Integrations-Cases aus. `pnpm test:coverage` führt sie zusammen mit den Unit-Tests aus und erzwingt die ≥ 95 %-Schwelle (`vitest.config.ts → coverage.thresholds`).

`loadEnv()` liest standardmäßig `process.env`. Wird `loadEnv(record)` mit einem expliziten Record aufgerufen — etwa in Unit-Tests, die ein Subset oder eine ungültige Konfiguration prüfen — wird **nur** dieser Record validiert; `process.env` wird in diesem Fall **nicht** zusätzlich gemerged. Damit bleiben die Tests deterministisch, auch wenn das umgebende Test-Step-ENV `KK_*`-Variablen für die externe DB setzt.

## API

Die API ist eine **REST-Schnittstelle** über JSON. Sämtliche Schemata (Request, Response, Fehler) werden mit **TypeBox** definiert und in Fastify als JSON-Schema registriert. Das `OpenAPI`-Dokument wird daraus generiert (siehe Sektion „OpenAPI").

### Konventionen

* **Pfad-Präfix:** Alle fachlichen Endpunkte liegen unter `/api/v1`. Die Versionierung ist Teil des Pfads. Bricht ein zukünftiges Schema die Kompatibilität, wird `/api/v2` zusätzlich eingeführt.
* **Property-Namen in JSON:** `camelCase` (z. B. `lastChanged`, `additionalNotes`). Datenbankspalten verwenden dieselben Namen in `snake_case` ohne Bedeutungsverschiebung (siehe Persistenz-Sektion); das Mapping erfolgt im Repository-Layer.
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

Die Konfiguration erfolgt **ausschließlich** über Environment-Variablen. Im produktiven Betrieb werden sie über das Helm Chart gesetzt; lokal über eine `.env`-Datei (von der Versionskontrolle ausgeschlossen) oder die Shell-Umgebung.

### Konventionen

* Alle Knusperkiste-spezifischen Variablen tragen das Präfix **`KK_`**, um Kollisionen mit Variablen anderer Tools zu vermeiden.
* Standardisierte ENV-Variablen ohne Präfix werden respektiert, soweit sie von externen Bibliotheken vorgegeben sind (z. B. `OTEL_*` aus der OpenTelemetry-Spezifikation).
* Beim Start validiert das Backend die ENV mit **`env-schema`** gegen ein TypeBox-Schema. Fehlende Pflichtwerte oder Typfehler führen zu einem **sofortigen Abbruch** mit Exit-Code ≠ 0; der HTTP-Server wird in diesem Fall gar nicht erst gestartet.
* Eine `.env.example` mit allen unten gelisteten Variablen (Pflichtfelder ohne Wert, optionale mit Default) wird im Repo gepflegt und ist Teil jeder Schema-Änderung.

### Variablen

| Name | Typ | Pflicht | Default | Beschreibung |
|---|---|---|---|---|
| `KK_PORT` | Integer 1–65535 | nein | `3000` | TCP-Port des HTTP-Servers |
| `KK_HOST` | String | nein | `0.0.0.0` | Bind-Adresse; im Container i. d. R. unverändert lassen |
| `KK_LOG_LEVEL` | `trace` \| `debug` \| `info` \| `warn` \| `error` \| `fatal` | nein | `info` | Pino-Log-Level |
| `KK_DB_HOST` | String | **ja** | — | MariaDB-Hostname |
| `KK_DB_PORT` | Integer 1–65535 | nein | `3306` | MariaDB-Port |
| `KK_DB_NAME` | String | **ja** | — | Name der Datenbank |
| `KK_DB_USER` | String | **ja** | — | DB-Benutzer |
| `KK_DB_PASSWORD` | String | **ja** | — | DB-Passwort. **Secret.** Niemals loggen, niemals committen |
| `KK_DB_POOL_MIN` | Integer ≥ 0 | nein | `1` | Minimale Pool-Größe |
| `KK_DB_POOL_MAX` | Integer ≥ 1 | nein | `10` | Maximale Pool-Größe |
| `KK_DB_CONNECT_TIMEOUT_MS` | Integer ≥ 1 | nein | `10000` | Timeout für einen einzelnen Verbindungsversuch |
| `KK_DB_IDLE_TIMEOUT_MS` | Integer ≥ 1 | nein | `30000` | Idle-Timeout für unbenutzte Pool-Verbindungen |
| `KK_HTTP_BODY_LIMIT_BYTES` | Integer ≥ 1024 | nein | `1048576` (1 MiB) | Maximaler Request-Body; Überschreitung führt zu `413 payload-too-large` |
| `OTEL_EXPORTER_OTLP_ENDPOINT` | URL | nein | — | OTLP-Endpoint (HTTP oder gRPC, je nach Protokoll-ENV). Ohne Wert wird **kein** Exporter geladen, das Backend läuft normal weiter |
| `OTEL_EXPORTER_OTLP_PROTOCOL` | `http/protobuf` \| `grpc` \| `http/json` | nein | `http/protobuf` | Standard-OTel-ENV |
| `OTEL_SERVICE_NAME` | String | nein | `knusperkiste-backend` | Standard-OTel-ENV |
| `NODE_ENV` | `development` \| `production` \| `test` | nein | `production` | Beeinflusst u. a. Pino-Pretty-Print im Dev-Modus |

Die `OTEL_*`-Variablen sind bewusst **ohne** `KK_`-Präfix, weil OpenTelemetry-SDKs sie automatisch lesen.

### Secrets

* **DB-Passwort** (`KK_DB_PASSWORD`) ist der einzige sicherheitskritische Wert.
* Im **Cluster-Betrieb** werden alle fünf DB-Connection-Werte (`KK_DB_HOST`, `KK_DB_PORT`, `KK_DB_NAME`, `KK_DB_USER`, `KK_DB_PASSWORD`) gemeinsam über einen Kubernetes-`Secret` bereitgestellt und vom Helm Chart per `secretKeyRef` als ENV in den Pod injiziert. Host, Port, Name und User sind nicht geheim, werden aber aus Konsistenz- und Rotationsgründen mit aufgenommen — der Connection-Block ist damit atomisch ersetzbar. Die Default-Keys im Secret sind `host`, `port`, `name`, `user`, `password`; die Zuordnung Key → ENV-Variable ist im Chart konfigurierbar (siehe [helm-chart.md](helm-chart.md), Sektion „Secrets & Konfiguration").
* In **lokaler Entwicklung** kommen die Werte aus einer `.env`-Datei oder der Shell-Umgebung. Das Backend kennt keinen Unterschied zur Cluster-Variante — die ENV-Variablen sehen für den Prozess gleich aus.
* Secrets dürfen **niemals** in Logs auftauchen. Pino wird mit einer Redaction-Liste konfiguriert, die mindestens `KK_DB_PASSWORD` und alle Pfade enthält, in denen Secrets durchlaufen können (z. B. Connection-Strings, Header `authorization`, `cookie`).
* Beim Start dumpt das Backend **niemals** die ENV als Block. Beim Start darf es eine kuratierte Konfigurations-Zusammenfassung loggen (Host, Port, Datenbank-Name, Pool-Größen, OTLP-Endpoint vorhanden ja/nein) — Passwörter, Tokens oder ähnliche Werte werden nie ausgegeben, auch nicht maskiert.
* `.env`-Dateien sind via `.gitignore` ausgeschlossen.

### Erweiterung

Jede neue ENV-Variable wird:

1. dem Schema in `backend/src/config/env.ts` hinzugefügt,
2. in dieser Tabelle dokumentiert,
3. in `.env.example` mit Default oder Platzhalter gepflegt,
4. bei Bedarf in das Helm Chart aufgenommen (siehe [helm-chart.md](helm-chart.md)).

Eine ENV-Variable, die nur in einem dieser vier Orte existiert, ist regelwidrig.

## Sicherheit & Auth

Die Applikation wird komplett zu Hause im privaten Netzwerk betrieben und ist nicht über das Internet erreichbar. Eine Userverwaltung und Authentifizierung ist nicht nötig.

## Logging

Logging erfolgt strukturiert über **Pino** (Fastify-Default).

### Format

* **Production** (`NODE_ENV=production`, also der Container-Standard): einzeiliges, JSON-strukturiertes Log auf `stdout`.
* **Development** (`NODE_ENV=development`): pretty-printed über `pino-pretty` für menschliche Lesbarkeit.
* **Test** (`NODE_ENV=test`): Logging ist standardmäßig stumm (`level: silent`), kann aber pro Test gezielt aktiviert werden.

Das Log-Level wird über `KK_LOG_LEVEL` gesteuert (siehe „Konfiguration & Secrets"); zulässige Werte sind `trace`, `debug`, `info`, `warn`, `error`, `fatal`. Default ist `info`.

### Access-Log

Jeder eingehende HTTP-Request wird genau einmal geloggt, nach Abschluss der Antwort, mit den folgenden Feldern:

| Feld | Inhalt |
|---|---|
| `method` | HTTP-Methode |
| `path` | Pfad inkl. Query-String. Aktuell enthalten keine Query-Parameter Secrets; falls in Zukunft welche eingeführt werden, sind sie der Redaction-Liste hinzuzufügen |
| `status` | HTTP-Statuscode der Antwort |
| `durationMs` | Bearbeitungsdauer in Millisekunden (Integer, gerundet) |
| `requestId` | Per-Request generierte ID (UUIDv4), zusätzlich als Header `x-request-id` zurückgegeben |
| `traceId` | Aktuelle OpenTelemetry-Trace-ID, falls vorhanden |
| `spanId` | Aktuelle OpenTelemetry-Span-ID, falls vorhanden |

Felder, die explizit **nicht** geloggt werden: User-Agent, Remote-IP, Content-Length, Header-Block. Sie können bei Bedarf später ergänzt werden, wenn ein konkreter Diagnosebedarf entsteht.

Die Endpunkte `/livez` und `/readyz` werden nicht im Access-Log protokolliert.

### Payload-Logging

* Im Erfolgsfall (`2xx`, `3xx`) wird **kein** Request- oder Response-Body geloggt.
* Bei Fehlerantworten (`4xx`, `5xx`) wird der **Request-Body** mit geloggt, sofern er JSON ist und das Body-Limit nicht überschreitet. Der **Response-Body** wird nie geloggt — er ist bei `application/problem+json` selbsterklärend über `type` und `detail`.
* Vor dem Logging durchläuft der Body die Pino-Redaction-Liste (siehe nächster Abschnitt).

### Redaction

Pino wird mit einer Redaction-Konfiguration eingerichtet, die mindestens folgende Pfade durch `[REDACTED]` ersetzt:

* `req.headers.authorization`
* `req.headers.cookie`
* `req.body.password`, `req.body.*.password` (Vorsorge, aktuell nicht im Schema)
* `*.KK_DB_PASSWORD`, `*.password`
* Connection-Strings, die `:password@` enthalten — als Sicherheitsnetz, falls jemand versehentlich eine URL loggt

Beim Start dumpt das Backend nicht die ENV als Block. Eine kuratierte Konfigurations-Zusammenfassung (Host, Port, DB-Name, Pool-Größen, OTLP-Endpoint vorhanden ja/nein) wird auf Level `info` einmalig geloggt — niemals Passwörter, Tokens oder Connection-Strings, auch nicht maskiert.

### Audit

Ein separates Audit-Log gibt es nicht. Änderungen an Rezepten sind über den Access-Log und die Spalte `lastChanged` der Entity nachvollziehbar; das genügt für den Heimnetz-Betrieb.

## Observability

Observability erfolgt über **OpenTelemetry** mit `@opentelemetry/auto-instrumentations-node`. Der Export ist **opt-in**: ohne gesetzten `OTEL_EXPORTER_OTLP_ENDPOINT` wird kein Exporter geladen, das Backend startet und arbeitet normal weiter (siehe „Konfiguration & Secrets").

### Service-Identität

* `service.name`: `knusperkiste-backend` (übersteuerbar via `OTEL_SERVICE_NAME`).
* `service.version`: aus `package.json` zur Build-Zeit eingebettet.
* `deployment.environment`: aus `NODE_ENV` abgeleitet.

### Signale

Es werden **alle drei** OTel-Signale exportiert, sofern ein Endpoint konfiguriert ist:

* **Traces** — über Auto-Instrumentation für `http`, `fastify`, `mysql2`. Für fachliche Operationen (z. B. Listen-Filterung) dürfen manuelle Spans ergänzt werden, wenn sie Diagnosewert haben.
* **Metriken** — Auto-Instrumentation liefert HTTP-Server- und DB-Client-Metriken. Zusätzlich werden zwei fachliche Custom-Metriken bereitgestellt:
  * `recipes_total` (Gauge) — aktuelle Anzahl Rezepte in der Datenbank.
  * `http_requests_total` (Counter, Labels: `route`, `method`, `status`) — kumulierte Request-Anzahl pro Route, Methode und Status. `route` ist das Fastify-Routenmuster (z. B. `/api/v1/recipes/:id`), nicht der konkrete Pfad — sonst explodiert die Kardinalität.
* **Logs** — Pino-Logs werden zusätzlich zur `stdout`-Ausgabe als OTel-Logs exportiert. Die `stdout`-Ausgabe bleibt bestehen, damit Cluster-Log-Collectoren weiterhin direkt arbeiten können.

### Sampling

Standard-Sampler ist `ParentBased(AlwaysOn)`. Im Heimnetz ist das Volumen klein genug, dass Vollsampling tragbar ist, und die Diagnosetiefe maximal. Der Sampler ist über `OTEL_TRACES_SAMPLER` und zugehörige Standard-OTel-ENV-Variablen übersteuerbar, falls später ein anderes Verhalten gebraucht wird.

### Verhalten ohne Collector

* Beim Start wird genau einmal geloggt, ob der OTel-Export aktiv ist (Endpoint vorhanden ja/nein).
* Wenn `OTEL_EXPORTER_OTLP_ENDPOINT` gesetzt, der Collector aber nicht erreichbar ist, soll das Backend **trotzdem laufen**. Export-Fehler werden auf Level `warn` mit Backoff geloggt; ein wiederholt unerreichbarer Collector darf weder den Prozess crashen noch HTTP-Anfragen blockieren.
* Auf keinen Fall darf ein OTel-Fehler zu einer Antwortverzögerung über die Auto-Instrumentation hinaus führen.

## Laufzeit

Das Backend läuft als Container. Das `Dockerfile` liegt unter `backend/Dockerfile` und ist Teil des Repositories.

### Image-Aufbau

Multi-Stage-Build, beide Stages nutzen dasselbe Base-Image, um `libc`-Diskrepanzen auszuschließen:

* **Stage 1 (build):** `node:22-alpine`. Installiert Dependencies via `pnpm install --frozen-lockfile`, läuft Typecheck, Lint und Build (`pnpm run build` → `dist/`). In dieser Stage liegen Devtools.
* **Stage 2 (runtime):** `node:22-alpine`. Erhält nur das, was zum Laufen nötig ist: `dist/`, die Migrations unter `drizzle/`, `package.json`, `pnpm-lock.yaml` und ein produktiv installierter Dependency-Tree (`pnpm install --frozen-lockfile --prod`).

Das Image enthält keine Quellen, keine Tests, keine Devtools, keine Caches.

### User & Dateisystem

* Der Container läuft als **non-root**. Es wird ein dedizierter User (z. B. `node`, der vom Base-Image bereits angelegt wird) genutzt; das Helm Chart setzt zusätzlich `runAsNonRoot: true` und einen Read-only-Root-Filesystem-Constraint, sofern möglich.
* Schreibzugriffe werden auf bekannte Pfade beschränkt; aktuell gibt es keine — bei Bedarf wird ein `emptyDir`-Volume gemountet.

### Prozess & Signals

* PID 1 ist der Node-Prozess. Zombie-Reaping ist nicht nötig, weil das Backend keine Subprozesse spawnt. Falls doch einmal welche dazukommen, wird der Container über das Kubernetes-Feld `shareProcessNamespace` bzw. lokal über `docker run --init` gestartet (siehe [helm-chart.md](helm-chart.md)). Es wird kein zusätzliches Init-Binary ins Image gelegt.
* **Graceful Shutdown:** Auf `SIGTERM` und `SIGINT` schließt das Backend den HTTP-Server (Fastify `app.close()`), wartet bis zu **10 Sekunden** auf den Abschluss in-flight befindlicher Requests, schließt anschließend den DB-Pool und beendet sich mit Exit-Code `0`. Wird die Frist überschritten, beendet sich der Prozess hart. Während dieser Phase werden keine neuen Requests mehr angenommen (`server.close()` lehnt sie auf TCP-Ebene ab); die Readiness-Probe hat den Pod ohnehin schon vorher aus dem Service genommen, sobald der Shutdown initiiert wurde.

### Port

Der Container exponiert genau einen Port, gesteuert durch `KK_PORT` (Default `3000`). Das `EXPOSE` im Dockerfile dokumentiert den Default; Kubernetes kann via ENV einen anderen Port erzwingen.

### Healthcheck

Das Dockerfile enthält **keinen** `HEALTHCHECK`. Verfügbarkeit und Bereitschaft prüft Kubernetes ausschließlich über die Endpunkte `/livez` und `/readyz` (siehe API-Sektion); das vermeidet konkurrierende Health-Pfade. Wer den Container lokal ohne Kubernetes betreibt, kann diese Endpunkte ebenso direkt abfragen.

### Image-Tags

Das Image wird in die **Forgejo Container Registry** gepusht und ist unter folgendem Pfad erreichbar:

```
git.k8s.risthaus.casa/risthauscasa/knusperkiste-backend
```

Der Woodpecker-Workflow (siehe [woodpecker-workflow.md](woodpecker-workflow.md)) tagged das Image konsistent nach folgendem Schema:

* `<sha>` — Kurzform der Git-Commit-SHA. Immer gesetzt, immer reproduzierbar.
* `<semver>` — z. B. `1.4.0`, nur auf semver-Tags des Repositories.
* `latest` — nur auf dem `main`-Branch, niemals auf Feature-Branches oder Tags.

Das Helm Chart referenziert in Production einen festen Tag (`<sha>` oder `<semver>`); `latest` ist explizit für Entwicklungs-Setups gedacht.

### Build-Args & ENV beim Build

* `service.version` aus `package.json` wird zur Build-Zeit als Build-Arg in das Image gebrannt und zur Laufzeit als Resource-Attribut für OpenTelemetry verwendet (siehe „Observability").
* `NODE_ENV` ist im Image fest auf `production` gesetzt; lokale Entwicklung läuft über `pnpm dev` ohne Container.

### Reproducibility

* `pnpm install --frozen-lockfile` ist Pflicht in beiden Stages — kein Drift gegenüber `pnpm-lock.yaml`.
* Das Final-Image enthält keine Build-Caches (`pnpm store prune` bzw. `--prod`-Install in einem frischen Layer).
* Das Image-SBOM wird vom Woodpecker-Workflow erzeugt und neben dem Image abgelegt; Details siehe [woodpecker-workflow.md](woodpecker-workflow.md).

## Verbindung zu globalen Coding-Regeln

Diese Datei ist normativ. Die globalen Regeln aus [../../AGENTS.md](../../AGENTS.md) gelten zusätzlich. Konkret heißt das für das Backend:

* **Sprache.** Quellcode, Bezeichner, Kommentare, JSDoc, Commit-Messages, Dateinamen, DB-Spaltennamen, Enum-Werte und API-Pfade sind **englisch**. End-User-sichtbare Texte — also `title` und `detail` in `application/problem+json` sowie zukünftige menschenlesbare Antworttexte — sind **deutsch**. Das Feld `type` (URI-Slug) bleibt englisch und stabil.
* **Tests pro Codepfad.** Jeder produktive Codepfad hat einen Unittest. Jede normative Aussage dieser Datei (Wertebereiche, HTTP-Status-Mappings, Pagination-Defaults, Tie-Break-Sortierung, Fehler-Payload-Form, Probe-Verhalten, ENV-Validation, Redaction, Graceful-Shutdown-Frist) muss durch mindestens einen Test abgedeckt sein. Tests, die eine Regel aus dieser Datei prüfen, referenzieren sie im Testnamen oder Kommentar (z. B. `backend.md §API: durationMinutes 5–999`).
* **Coverage.** Line- und Branch-Coverage ≥ 95 % pro Komponente, hart erzwungen über `vitest run --coverage` (siehe Stack-Sektion).
* **Untested Code.** Wenn ein Codepfad ausnahmsweise nicht getestet werden kann, ist er mit einem Kommentar `// untested(<reason>): <details>` zu markieren plus dem passenden Coverage-Pragma des Tools (`/* v8 ignore next */` o. ä.). Eine Begründung, warum keine Testabdeckung erfolgt, ist Pflicht.
* **Nachfragen statt raten.** Punkte aus „Offene Fragen" dürfen Agents nicht eigenmächtig entscheiden — siehe nächste Sektion.

## Offene Fragen

Die folgenden Punkte sind bewusst noch nicht entschieden. Agents dürfen sie **nicht** stillschweigend in Code festklopfen; sie sind beim Nutzer zu klären, bevor implementiert wird, und das Ergebnis ist in dieser Datei zu dokumentieren.

* **Connection-Pool-Defaults im laufenden Betrieb.** Bestätigt: Min 1 / Max 10 / Connect 10 s / Idle 30 s sind die produktiven Defaults (siehe „Konfiguration & Secrets"). Falls sich im Betrieb zeigt, dass sie nicht passen, sind die neuen Werte hier nachzutragen.
* **Rate-Limiting / Body-Inspection.** Aktuell nur Body-Size-Limit (1 MiB). Ob Rate-Limiting im Heimnetz nötig ist, ist offen.
* **CORS.** Frontend und Backend werden voraussichtlich unter derselben Origin ausgeliefert (Ingress vor beiden). Ob eine CORS-Konfiguration nötig wird, hängt vom Frontend-Setup ab — siehe [web-frontend.md](web-frontend.md).
* **Manuelle OTel-Spans.** Welche fachlichen Operationen zusätzlich zu Auto-Instrumentation eigene Spans erhalten, wird beim Implementieren entschieden und hier ergänzt.
* **Statisches Frontend-Hosting.** Bestätigt: das Frontend wird in einem **separaten nginx-Container** ausgeliefert (siehe [web-frontend.md](web-frontend.md), Sektion „Container-Image" und [helm-chart.md](helm-chart.md), Sektion „Ingress-Routing"). Das Backend liefert keine statischen Frontend-Assets aus.
* **Bilder/Uploads.** Nicht im Scope der ersten Iteration (siehe Entscheidung beim Stack-Setup). Kommt das Feature, fallen Folgeentscheidungen an: Speicherort, Multipart-Handling, Größenlimit, Image-Verarbeitung. Diese Sektion hier ist dann zu aktualisieren.
