# KnusperKiste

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

### Empfohlener Weg: `dev-start.sh`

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
