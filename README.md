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
├── backend/                     # Backend-Quelle (geplant)
├── frontend/                    # Frontend-Quelle (geplant)
├── charts/                      # Helm Chart (geplant)
├── scripts/ci/                  # CI-Helperskripte (geplant)
└── .woodpecker/                 # Woodpecker CI Pipelines (geplant)
```

## Voraussetzungen

- **Node.js 22 LTS**
- **pnpm** (Paketmanager)
- **MariaDB 10.6+** (lokal oder per Docker)
- Für Helm-Deployment: **Helm 3.10+**, **kubectl**, **Docker**

## Quickstart (geplant)

> **Hinweis:** Die Komponenten sind noch nicht implementiert. Die folgenden Befehle dokumentieren den geplanten Workflow und werden nach der Implementierung funktionieren.

### 1. Abhängigkeiten installieren

```bash
pnpm install
```

### 2. Datenbank starten

```bash
docker run -d --name knusperkiste-db \
  -e MYSQL_ROOT_PASSWORD=root \
  -e MYSQL_DATABASE=knusperkiste \
  -e MYSQL_USER=knusper \
  -e MYSQL_PASSWORD=knusper \
  -p 3306:3306 \
  mariadb:10.6
```

### 3. Backend starten

```bash
cd backend
pnpm dev
```

Das Backend ist unter `http://localhost:3000` erreichbar.

### 4. Frontend starten

```bash
cd frontend
pnpm dev
```

Das Frontend ist unter `http://localhost:5173` erreichbar.

### Tests, Lint, Typecheck

```bash
pnpm test        # Alle Tests mit Coverage (>95% erforderlich)
pnpm lint        # ESLint + Prettier
pnpm typecheck   # tsc --noEmit
```

## Regeln für die Entwicklung

Alle Coding-Regeln sind in der [`AGENTS.md`](AGENTS.md) definiert. Die wichtigsten Punkte:

- **Tests sind Pflicht** — jeder produktive Codepfad muss durch Unittests abgedeckt sein (≥95% Line- und Branch-Coverage).
- **Markdown-Dokumente sind normativ** — die Spezifikationen unter `docs/components/` sind die verbindliche Anforderungsquelle.
- **Bei Unklarheiten: nachfragen, nicht raten.**
