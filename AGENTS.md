# Knusperkiste

Webapplikation zur Verwaltung einfacher Rezepte für eine Heißluftfritteuse / AirFryer. Entwicklung erfolgt per VibeCoding, ein LLM erzeugt den Code, ein Mensch führt Reviews und Merges durch.

## Sprache (wichtig, abweichend von Defaults)

* **Quellcode, Bezeichner, Kommentare, Commit-Messages, Dateinamen: Englisch.**
* **Alle benutzersichtbaren UI-Texte, Fehlermeldungen, UI-Labels: Deutsch.**
* Diese Markdown-Dateien (inkl. dieser Datei) sind auf Deutsch und sind **normativ** — sie sind die Anforderungsquelle.

## Verbindliche Coding-Regeln

Diese Regeln gelten ohne Ausnahme:

* Für jeden produktiven Codepfad muss ein Unittest existieren.
* Tests sollen nachweisen, dass der Code die Anweisungen aus den Markdown-Dateien dieses Repos erfüllt — d. h. Tests beziehen sich nicht nur auf Implementierungsdetails, sondern auf die hier dokumentierten Regeln und Komponentenbeschreibungen.
* Testabdeckung: Line- und Branch Coverage muss bei >95% liegen. Ungetesteter Code muss explizit als solcher markiert mit einem Kommentar markiert sein. In dem Kommentar muss eine Begründung stehen, warum der Code nicht testbar ist.
* Bei Unklarheiten: **nachfragen, nicht raten.** Annahmen sind keine zulässige Vorgehensweise.

## Architektur (geplant)

Knusperkiste besteht aus mehreren Komponenten. Stand jetzt sind sie noch **nicht implementiert** — das Repo ist im Greenfield-Zustand:

* **Backend** — Node.js. Details noch nicht festgelegt.
* **Web Frontend** — Details noch nicht festgelegt.
* **Helm Chart** — für Deployment. Details noch nicht festgelegt.
* **Woodpecker Workflow** — erzeugt und veröffentlicht Container Images in einer Forgejo Container Registry sowie das Helm Chart in einer Forgejo Package Registry.

Wenn ein Agent eine dieser Komponenten anlegt: **bitte die jeweilige Sektion in dieser Datei mit den getroffenen Entscheidungen aktualisieren** (Sprache/Framework, Build-Tool, Testrunner, Coverage-Tool, exakte Befehle für `install / build / test / lint / typecheck`, Pfad zur Komponente). Nachfolgende Agents werden sich auf diese Datei verlassen.

## Repo-Status

* Keine Manifests (`package.json`, `Chart.yaml`, …), keine Lockfiles, keine CI vorhanden.
* Keine etablierten Befehle für Build/Test/Lint — diese sind beim Anlegen der ersten Komponente festzulegen und hier zu dokumentieren.
* `README.md` ist ein Stub.

## Hinweise für Agents

* Vor dem Schreiben von Code: prüfen, ob die nötigen Festlegungen (z. B. Framework, Testrunner) in dieser Datei dokumentiert sind. Falls nicht — **beim Nutzer rückfragen**, bevor du eine Wahl triffst, da diese Wahl alle Folgearbeit prägt.
* Tests sind kein Nice-to-have. Code ohne Test ist regelwidrig.
* UI-Strings nie in Englisch hardcoden. Wenn noch keine i18n-Lösung existiert, muss diese Frage geklärt werden, bevor UI-Code entsteht.
