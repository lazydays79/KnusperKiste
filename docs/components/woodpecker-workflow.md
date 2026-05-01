# Woodpecker Workflow

Diese Datei beschreibt den CI/CD-Workflow für Knusperkiste, betrieben mit
Woodpecker CI. Sie ist normativ — Agents müssen sich an die hier
dokumentierten Festlegungen halten und diese Datei beim Treffen neuer
Entscheidungen aktualisieren.

> Status: noch nicht implementiert. Die folgenden Sektionen sind Platzhalter
> und werden vom Nutzer gefüllt bzw. vom umsetzenden Agent nach Rückfrage
> ergänzt.

## Zweck und Verantwortlichkeiten

Der Workflow:

* prüft Code (Lint, Typecheck, Tests, Coverage),
* baut Container Images für Backend und Frontend,
* veröffentlicht Container Images in einer **Forgejo Container Registry**,
* baut und veröffentlicht das Helm Chart in einer **Forgejo Package Registry**.

## Pfad im Repo

_TODO: z. B. `.woodpecker.yaml` oder `.woodpecker/*.yaml`._

## Pipelines / Stages

_TODO: Übersicht der Stages und ihrer Reihenfolge. Welche Stages laufen pro
Push, welche nur auf Tags / `main`?_

## Auslöser

_TODO: Push auf welche Branches? Tag-Schema für Releases? Pull-Request-
Verhalten?_

## Qualitäts-Gates

* Tests müssen grün sein.
* Coverage-Schwelle gemäß [../../AGENTS.md](../../AGENTS.md) (>95 % Line und
  Branch) wird hart erzwungen — Build schlägt sonst fehl.
* Lint und Typecheck müssen grün sein.
* _TODO: weitere Gates (Image-Scan, SBOM, Signaturen)?_

## Artefakte

* Container Images: _TODO — Namensschema, Tag-Strategie, Registry-Pfad._
* Helm Chart: _TODO — Versionsschema, Package-Registry-Pfad._

## Secrets

_TODO: Liste der benötigten Woodpecker-Secrets (Registry-Credentials,
Signier-Schlüssel, …). Niemals Secrets im Repo committen._

## Offene Fragen

_TODO_
