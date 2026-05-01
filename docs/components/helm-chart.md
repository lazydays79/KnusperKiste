# Helm Chart

Diese Datei beschreibt das Helm Chart für das Deployment von Knusperkiste. Sie
ist normativ — Agents müssen sich an die hier dokumentierten Festlegungen
halten und diese Datei beim Treffen neuer Entscheidungen aktualisieren.

> Status: noch nicht implementiert. Die folgenden Sektionen sind Platzhalter
> und werden vom Nutzer gefüllt bzw. vom umsetzenden Agent nach Rückfrage
> ergänzt.

## Zweck und Verantwortlichkeiten

_TODO: Welche Komponenten deployed das Chart (Backend, Frontend, ggf.
Datenbank, Ingress, …)?_

## Pfad im Repo

_TODO: z. B. `charts/knusperkiste/`_

## Chart-Metadaten

* Chart-Name: _TODO_
* API-Version: _TODO_
* Versionierungsschema (Chart-Version vs. App-Version): _TODO_

## Zielumgebung

* Kubernetes-Mindestversion: _TODO_
* Erwartete Cluster-Voraussetzungen (Ingress-Controller, Storage-Class, …): _TODO_

## Werte (`values.yaml`)

_TODO: Dokumentation der wichtigsten Werte. Defaults müssen produktionssicher
oder explizit als Dev-Defaults markiert sein._

## Container Images

_TODO: Welche Images werden referenziert? Aus welcher Registry? Tag-Strategie?
Verknüpfung mit dem Woodpecker-Workflow (siehe
[woodpecker-workflow.md](woodpecker-workflow.md))._

## Secrets & Konfiguration

_TODO: Wie werden Secrets injiziert (K8s Secret, ExternalSecrets, …)? Welche
ENV-Variablen erwartet das Backend (siehe [backend.md](backend.md))?_

## Tests

_TODO: `helm lint`, `helm template`-Snapshots, ggf. `helm test`-Hooks. Test-
und Coverage-Erwartungen aus [../../AGENTS.md](../../AGENTS.md) gelten sinngemäß._

## Befehle

* Lint: _TODO (z. B. `helm lint charts/knusperkiste`)_
* Template-Render: _TODO_
* Package: _TODO_
* Publish: _siehe [woodpecker-workflow.md](woodpecker-workflow.md)_

## Offene Fragen

_TODO_
