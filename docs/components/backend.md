# Backend

Diese Datei beschreibt das Backend von Knusperkiste. Sie ist normativ — Agents
müssen sich an die hier dokumentierten Festlegungen halten und diese Datei beim
Treffen neuer Entscheidungen aktualisieren.

## Zweck und Verantwortlichkeiten

Das Backend verwaltet die Rezepte für die Heißluftfritteuse. 

## Technologie-Stack

* Sprache / Laufzeitumgebung: NodeJS
* Framework: _TODO_
* Build-Tool: _TODO_
* Testrunner: _TODO_
* Coverage-Tool: _TODO_
* Linter / Formatter: _TODO_
* Typecheck: _TODO_

## Pfad im Repo

Der Code für das Backend liegt im Repository im Verzeichnis `backend/`. 

## Persistenz

Die Rezepte werden in einer MariaDB gespeichert. Zugangsdaten wie Username, Passwort, Server, Datenbankname oder Connectionstrings werden über Umgebungsvariablen zur Verfügung gestellt.

### Entity Beschreibung

Ein Rezept besteht aus folgenden Teilen:

1. id (Primärschlüssel, auto increment)
2. Last Changed (Zeitstempel mit dem Zeitpunkt, wann das Entity angelegt oder zuletzt bearbeitet wurde)
3. Rezeptname (Text mit einer Länge zwischen 0 und 200 Zeichen)
4. Programm (Enum mit den möglichen Werten AIRFRY, ROAST, BAKE, GRILL, REHEAT, DRY oder PROOF)
5. Fach (Enum mit den möglichen Werten OBEN, UNTEN oder EGAL)
6. Temperatur in ° Celsius (Maximal dreistelliger, positiver Integer im Wertebereich 30-250)
7. Dauer in Minuten (Maximal dreistelliger, positiver Integer im Wertebereich 5-60)
8. Zusätzliche Angaben (Text mit einer Länge von bis zu 4096 Zeichen)

Alle Felder außer "Zusätzliche Angaben" sind Pflichtfelder.

### Migrations

Das Backend prüft beim Start, ob die Tabellen in der Datenbank vorhanden sind und legt sie an, falls sie fehlen.

### Verhalten bei Nichterreichbarkeit der Datenbank

Sollte die Datenbank beim Start oder im laufenden Betrieb nicht verfügbar sein, so darf die Backend Applikation nicht crashen, sondern soll in einer Rertry Loop eine Minute warten und testen, ob die Datenbank wieder verfügbar ist.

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