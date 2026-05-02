# KnusperKiste

[![status-badge](https://woodpecker.k8s.risthaus.casa/api/badges/30/status.svg?events=push%2Cmanual%2Ccron%2Cdeployment%2Cpull_request_metadata%2Cpull_request_closed%2Cpull_request%2Crelease%2Ctag)](https://woodpecker.k8s.risthaus.casa/repos/30)

Webapplikation zur Verwaltung einfacher Rezepte für eine Heißluftfritteuse / AirFryer.

## Zweck

KnusperKiste ermöglicht es, Rezepte für die Heißluftfritteuse zentral zu erfassen, zu durchsuchen und zu bearbeiten. Die Anwendung ist für den **Single-User-Betrieb im Heimnetz** konzipiert — keine Authentifizierung, keine Multi-User-Aspekte.

## Architektur

KnusperKiste besteht aus vier Komponenten. Jede Komponente hat ein eigenes, **normatives** Dokument unter [`docs/components/`](docs/components/), das alle technischen Festlegungen enthält:

| Komponente | Beschreibung | Dokumentation |
|---|---|---|
| Backend | REST-API zur Rezeptverwaltung (Node.js, Fastify, MariaDB) | [docs/components/backend.md](docs/components/backend.md) |
| Web Frontend | SPA zur Rezeptverwaltung (React, Vite) | [docs/components/web-frontend.md](docs/components/web-frontend.md) |
| Helm Chart | Deployment auf Kubernetes | [docs/components/helm-chart.md](docs/components/helm-chart.md) |
| Woodpecker Workflow | CI/CD-Pipeline (Build, Test, Release) | [docs/components/woodpecker-workflow.md](docs/components/woodpecker-workflow.md) |

## Repo-Struktur

```
├── AGENTS.md                    # Verbindliche Regeln für Coding & Agents
├── README.md                    # Dieser Einstiegspunkt
├── docs/
│   └── components/              # Normative Spezifikationen pro Komponente
│       ├── backend.md
│       ├── web-frontend.md
│       ├── helm-chart.md
│       └── woodpecker-workflow.md
├── backend/                     # Backend-Quelle
├── frontend/                    # Frontend-Quelle
├── charts/                      # Helm Chart (geplant)
├── scripts/ci/                  # CI-Helperskripte (geplant)
└── .woodpecker/                 # Woodpecker CI Pipelines
```

## Voraussetzungen

- **Node.js 22 LTS**
- **pnpm** (Paketmanager)
- **Podman** (für die lokale Datenbank)
- Für Helm-Deployment: **Helm 3.10+**, **kubectl**, **Docker**

## Quickstart

### Devcontainer (empfohlen)

Der schnellste Weg in die Entwicklung: Öffne das Projekt in VS Code und starte den Devcontainer. Alles kommt fertig konfiguriert — Node.js 22, pnpm, MariaDB, Helm, kubectl und die passenden VS-Code-Extensions.

**Voraussetzungen:**
- [VS Code](https://code.visualstudio.com/) mit der [Dev Containers Extension](https://marketplace.visualstudio.com/items?itemName=ms-vscode-remote.remote-containers)
- Docker oder Podman (mit Docker-API-Kompatibilität, z. B. `podman system service`)

**Starten:**
1. Öffne das Projekt in VS Code
2. Drücke `Ctrl+Shift+P` → **„Dev Containers: Reopen in Container"**
3. Warte, bis der Container gebaut und die Dependencies installiert sind (~1–2 Minuten beim ersten Mal)

Danach sind alle Dienste bereit:
- **MariaDB** läuft als eigener Service (`db`), erreichbar unter Hostname `db`, Port `3306`
- Das Backend ist konfiguriert und kann mit `cd backend && pnpm dev` gestartet werden
- Das Frontend kann mit `cd frontend && pnpm dev` gestartet werden

#### Dienste innerhalb des Containers starten

Backend und Frontend werden separat in eigenen Terminal-Tabs gestartet:

```bash
# Terminal 1 — Backend
cd backend
pnpm dev
# → http://localhost:3000 (Health: GET /readyz)

# Terminal 2 — Frontend
cd frontend
pnpm dev
# → http://localhost:5173 (Vite-Proxy leitet /api an localhost:3000)
```

Der Vite-Dev-Server proxyt `/api` automatisch an das Backend auf Port 3000 — keine weitere Konfiguration nötig.

#### Datenbank-Verbindung

| Einstellung | Wert |
|---|---|
| Hostname | `db` (Docker Compose Service-Name) |
| Port | `3306` |
| Datenbank | `knusperkiste` |
| Benutzer | `knusperkiste` |
| Passwort | `knusperpass` |

Die Environment-Variablen `KK_DB_*` und `NODE_ENV` sind im Container bereits gesetzt. Die `backend/.env`-Datei wird automatisch aus `.env.example` erzeugt, wenn sie noch nicht existiert.

#### Persistenz

Das MariaDB-Daten-Volume ist als Docker-Volume (`mariadb-data`) angelegt und überlebt Container-Neustarts. Zum Zurücksetzen:

```bash
docker compose -f .devcontainer/docker-compose.yml down -v
```

#### Ports

| Dienst | Container-Port | Host-Port |
|---|---|---|
| Backend (Fastify) | 3000 | 3000 |
| Frontend (Vite) | 5173 | 5173 |
| MariaDB | 3306 | 3306 |

### Empfohlener Weg (ohne Devcontainer): `dev-start.sh`

Das Script `dev-start.sh` startet die komplette lokale Entwicklungsumgebung auf einen Schlag:

```bash
./dev-start.sh
```

Es führt nacheinander aus:

1. **MariaDB** in einem Podman-Container (`knusperkiste-db`), oder nutzt einen bestehenden
2. **Backend** (`pnpm dev`), wartet auf `/readyz`
3. **Frontend** (`pnpm dev`), Vite-Proxy leitet `/api` automatisch an `localhost:3000`

Bei **Strg+C** werden alle Dienste sauber beendet.

### Manueller Weg

Wer die Schritte einzeln ausführen möchte:

#### 1. Datenbank starten

```bash
podman run -d --name knusperkiste-db \
  -e MYSQL_ROOT_PASSWORD=root \
  -e MYSQL_DATABASE=knusperkiste \
  -e MYSQL_USER=knusperkiste \
  -e MYSQL_PASSWORD=knusperpass \
  -p 3306:3306 \
  mariadb:11
```

#### 2. Backend konfigurieren

```bash
cp backend/.env.example backend/.env
# Bearbeite backend/.env und setze KK_DB_PASSWORD=knusperpass
```

#### 3. Backend starten

```bash
cd backend
pnpm dev
```

Das Backend ist unter `http://localhost:3000` erreichbar. Health-Check: `GET /readyz`.

#### 4. Frontend starten

```bash
cd frontend
pnpm dev
```

Das Frontend ist unter `http://localhost:5173` erreichbar und verbindet sich über den Vite-Proxy mit dem Backend.

### Tests, Lint, Typecheck

```bash
# Pro Komponente:
cd backend && pnpm test:coverage   # Tests mit Coverage-Gate (≥95%)
cd frontend && pnpm test:coverage

pnpm lint        # ESLint + Prettier (pro Komponente)
pnpm typecheck   # tsc --noEmit (pro Komponente)
```

## Regeln für die Entwicklung

Alle Coding-Regeln sind in der [`AGENTS.md`](AGENTS.md) definiert. Die wichtigsten Punkte:

- **Tests sind Pflicht** — jeder produktive Codepfad muss durch Unittests abgedeckt sein (≥95% Line- und Branch-Coverage).
- **Markdown-Dokumente sind normativ** — die Spezifikationen unter `docs/components/` sind die verbindliche Anforderungsquelle.
- **Bei Unklarheiten: nachfragen, nicht raten.**
