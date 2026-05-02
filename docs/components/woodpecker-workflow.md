# Woodpecker Workflow

Diese Datei beschreibt den CI/CD-Workflow für Knusperkiste, betrieben mit
Woodpecker CI. Sie ist normativ — Agents müssen sich an die hier
dokumentierten Festlegungen halten und diese Datei beim Treffen neuer
Entscheidungen aktualisieren.

## Zweck und Verantwortlichkeiten

Der Workflow:

* prüft Code (Lint, Typecheck, Tests, Coverage) für Backend, Frontend, Helm-Chart und CI-Helper-Scripts,
* baut Container Images für Backend und Frontend,
* veröffentlicht Container Images in einer **Forgejo Container Registry**,
* baut und veröffentlicht das Helm Chart in einer **Forgejo Package Registry** (OCI),
* erzeugt ein Software Bill of Materials (SBOM) je Image und hängt es über `cosign attach sbom` ans Image im Registry,
* erkennt Drift zwischen Backend-OpenAPI und committetem Frontend-Schema/Typen.

Maximale Parallelität ist explizites Designziel. Wo Stages keine echte
Datenabhängigkeit haben, laufen sie parallel. Sequenzielle Abhängigkeiten
sind unten in der Topologie pro Pipeline begründet.

## Pfad im Repo

Multi-Pipeline-Setup unter `.woodpecker/`. Jede Datei ist eine eigenständige
Woodpecker-Pipeline mit eigenem Forgejo-Commit-Status:

```
.woodpecker/
  lint.yaml            # Lint + Typecheck + Tests + Coverage + helm lint/unittest/kubeconform
  openapi-check.yaml   # Backend gegen ephemere MariaDB hochfahren, openapi.json + generated.ts vergleichen
  build-images.yaml    # Backend- und Frontend-Image bauen, optional pushen, Trivy-Scan, SBOM-Attach
  chart.yaml           # Chart.appVersion setzen, helm package, helm push (OCI)
```

Der Server-Default-Pfad `.woodpecker/` wird genutzt; keine abweichenden
Repo-Settings.

CI-Helper-Scripts liegen unter `scripts/ci/`:

```
scripts/ci/
  set-chart-version.sh    # yq-basierte Chart.yaml-Update-Logik (siehe 'Chart.yaml-Versionierung')
  compute-image-tags.sh   # CSV-Tag-Liste + PUSH=true|false (siehe 'Image-Tag-Strategie')
```

Bats-Tests dieser Scripts liegen unter `tests/ci/`:

```
tests/ci/
  set-chart-version.bats
  compute-image-tags.bats
```

## Auslöser

Jede der vier Pipelines hat denselben Top-Level-Trigger:

```yaml
when:
  - event: [push, tag, pull_request]
    path:
      exclude: ['**/*.md']
  - event: manual
```

Pipelines werden **übersprungen**, wenn ein Commit ausschließlich Markdown-Dateien (`*.md`) ändert. `manual`-Triggers laufen immer (kein Path-Filter).

Verhalten je Event:

| Event | Branch / Ref | lint | openapi-check | build-images | chart |
|---|---|---|---|---|---|
| `push` (nur `*.md`) | beliebig | ⏭️ skip | ⏭️ skip | ⏭️ skip | ⏭️ skip |
| `pull_request` | beliebig | ✅ | ✅ | Build-only (kein Push), Scan/SBOM aus | Package-only (kein Push) |
| `push` | non-main | ✅ | ✅ | Build-only (kein Push), Scan/SBOM aus | Package-only (kein Push) |
| `push` | `main` | ✅ | ✅ | Build + **Push** `<sha7>,latest` + Trivy + SBOM-Attach | Chart.appVersion=`<sha7>` + **Push** OCI |
| `tag` | `refs/tags/v*.*.*` | ✅ | ✅ | Build + **Push** `<semver>,<sha7>` + Trivy + SBOM-Attach | Chart.appVersion=`<semver>`, Chart.version=`<semver>` + **Push** OCI |
| `manual` | beliebig | ✅ | ✅ | Build-only (Behandelt wie pull_request) | Package-only |

Forks: Woodpecker stellt Secrets bei PRs aus Forks per Default nicht bereit.
Build- und Push-Schritte ohne Login schlagen damit kontrolliert fehl bzw. die
`*-no-push`-Variante übernimmt.

Tag-Schema: **`v<MAJOR>.<MINOR>.<PATCH>`** (z. B. `v1.4.0`). Pre-Releases
(`v1.4.0-rc1`) werden vom Helper-Script `set-chart-version.sh` als
ungültig zurückgewiesen — eine spätere Erweiterung ist hier zu dokumentieren.

## Pipeline-Topologie

```
                       ┌──────────────┐
                       │     lint     │
                       └──────┬───────┘
                              │
                              ▼
                  ┌───────────────────────┐
                  │    openapi-check      │
                  └───────────┬───────────┘
                              │
              ┌───────────────┴────────────────┐
              ▼                                ▼
      ┌──────────────┐                ┌────────────────┐
      │ build-images │                │     chart      │
      └──────────────┘                └────────────────┘
```

`build-images` und `chart` haben **keine Datenabhängigkeit** voneinander
und laufen parallel. `chart` referenziert intern `Chart.appVersion`, das
auf `<sha7>` bzw. `<semver>` gesetzt wird — **nicht** auf einen Image-Digest.
Image- und Chart-Push laufen daher parallel; konvergieren tut der Wert über
die identische Tag-/SHA-Quelle (`CI_COMMIT_SHA` / `CI_COMMIT_TAG`), die in
beiden Pipelines aus dem Woodpecker-Kontext kommt. Damit ist die
sequenzielle Abhängigkeit `chart → build-images` (für Tag-Konsistenz)
**nicht** nötig.

`lint` und `openapi-check` laufen unabhängig voneinander; ich habe
`openapi-check` trotzdem **nicht** als Abhängigkeit von `build-images` /
`chart` gemacht, sondern parallel zu `lint` belassen — beide sind
Quality-Gates, deren Erfolg Voraussetzung für `build-images` und `chart`
ist. Im Implementations-Stand listen `build-images` und `chart` deshalb
beide als `depends_on`.

### Innerhalb der Pipelines

Jede Pipeline parallelisiert intern, wo immer es möglich ist. Sequenzielle
Abhängigkeiten:

* **lint.yaml**
  * `backend-install`, `frontend-install`, `helm-lint`, `helm-unittest`, `helm-kubeconform` und `scripts-bats` starten alle gleichzeitig (`depends_on: []`).
  * `backend-lint`, `backend-typecheck`, `backend-test-coverage` hängen nur an `backend-install` und laufen untereinander parallel.
  * Analog für Frontend, plus `frontend-build` (Voraussetzung für `frontend-size`).
* **openapi-check.yaml**: `install → build-backend → fetch-openapi → regenerate-types → drift-check`. Sequenz unvermeidbar: man kann das Backend-Image-Binary nicht starten, bevor es gebaut ist; man kann `openapi.json` nicht ziehen, bevor das Backend bereit ist; man kann `generated.ts` nicht regenerieren, ohne die frische `openapi.json`. Ein MariaDB-Service-Container läuft parallel und ist der einzige nebenläufige Pfad.
* **build-images.yaml**: `compute-tags → (build-backend ∥ build-frontend)`; pro Image dann `build-* → trivy-scan-* ∥ sbom-*`. Backend- und Frontend-Build laufen parallel. Trivy ist `failure: ignore`, daher unkritisch.
* **chart.yaml**: `set-versions → helm-package → helm-push`. Streng sequenziell, weil jede Stufe das Artefakt der vorherigen konsumiert.

## Image-Tag-Strategie

Das Helper-Script `scripts/ci/compute-image-tags.sh` ist die einzige Quelle
der Wahrheit für Image-Tags. Verhalten (vollständig durch Bats-Tests
abgedeckt, siehe `tests/ci/compute-image-tags.bats`):

| Event | `--branch` | Stdout (CSV) | Stderr |
|---|---|---|---|
| `tag v<semver>` | — | `<semver>,<sha7>` | `PUSH=true` |
| `push` | `main` | `<sha7>,latest` | `PUSH=true` |
| `push` | nicht `main` | `<sha7>` | `PUSH=false` |
| `pull_request` | — | `<sha7>` | `PUSH=false` |
| `manual` | — | `<sha7>` | `PUSH=false` |

`<sha7>` = erste 7 Zeichen der vollständigen Commit-SHA aus
`CI_COMMIT_SHA`. `<semver>` = Tag ohne führendes `v`, geprüft auf das Format
`X.Y.Z` mit nicht-negativen Integern. Pre-Release-Tags und Build-Metadaten
werden als ungültig abgelehnt.

`latest` wird **nur** auf `main` gesetzt, nie auf semver-Tags und nie auf
PRs — konsistent mit
[backend.md](backend.md), Sektion „Image-Tags", und
[web-frontend.md](web-frontend.md), Sektion „Image-Tags".

Image-Pfade (fest verdrahtet im Workflow):

* Backend: `git.k8s.risthaus.casa/risthauscasa/knusperkiste-backend`
* Frontend: `git.k8s.risthaus.casa/risthauscasa/knusperkiste-frontend`

### Tag-Dateiformate im Workflow

Der `compute-tags`-Step persistiert die Tag-Liste in zwei Formaten:

* `.ci/tags.csv` — kommagetrennt (`<tag1>,<tag2>`); diese Form ist
  Bats-getestet und wird von Trivy- und SBOM-Steps via `cut -d',' -f1`
  konsumiert (primärer Tag für Pull/Pin).
* `.ci/tags.txt` — newlinegetrennt (ein Tag pro Zeile); wird vom
  `woodpeckerci/plugin-docker-buildx` als `tags_file` genutzt. Das
  Plugin parst trotz seiner Doku-Aussage ausschließlich `\n` als
  Separator (siehe Plugin-Source `plugin/impl.go`,
  `strings.Split(..., "\n")`); ein CSV-File würde als ein einziger
  Tag-String geparst und liefert dann `invalid reference format`.

## Image-Build

* **Tool:** Plugin `woodpeckerci/plugin-docker-buildx:5.2.0`. Es baut, taggt und pusht in einem Schritt.
* **Plattform:** Nur `linux/amd64`. Multi-Arch (arm64) ist bewusst out-of-Scope der ersten Iteration; wenn arm64 später nötig wird, wird hier ergänzt.
* **Cache:** Kein Cross-Run-Cache. Jeder Build installiert alle Dependencies und baut die Images frisch — maximale Reproduzierbarkeit. Bei sich verändernden Build-Zeiten ist hier ein S3- oder Volume-basierter Cache nachzurüsten.
* **Privileged-Plugin-Setting:** Das `plugin-docker-buildx`-Image muss in der Server-Konfiguration der Woodpecker-Instanz unter `WOODPECKER_PLUGINS_PRIVILEGED` aufgeführt sein. Ohne diese Server-Einstellung schlägt der Image-Build fehl. Diese Anforderung ist **Server-seitig**, kein Repo-Setting.

### Push-Authentifizierung

Ein einziges Woodpecker-Secret namens **`FORGEJO_PACKAGE_REGISTRY_TOKEN`**
wird sowohl für Container-Registry-Pushes als auch für Helm-Chart-Pushes
verwendet (Anforderung des Repos). Der zugehörige Username ist nicht
geheim und wird zur Laufzeit aus der Woodpecker-Built-in-Variable
`${CI_REPO_OWNER}` substituiert (z. B. `risthauscasa`). Ein zweites
Secret wird **nicht** angelegt.

## Container-Scan (Trivy)

Pro gepushtes Image läuft `trivy image --severity HIGH,CRITICAL`. Das
Ergebnis wird als Datei unter `artifacts/trivy-{backend,frontend}.txt`
abgelegt. Der Step ist **nicht-blockierend** (`failure: ignore`):
Base-Image-CVEs sollen Releases nicht dauerblockieren. Sobald wir eine
Patch-Disziplin etabliert haben, wird das Gate scharf geschaltet — die
Änderung wird hier dokumentiert.

## SBOM

Pro gepushtes Image:

1. `syft <image-ref> -o spdx-json=artifacts/sbom-<component>.spdx.json` erzeugt das SBOM im SPDX-JSON-Format.
2. `cosign attach sbom --sbom <file> --type spdx <image-ref>` hängt das SBOM als OCI-Referrer-Artifact ans Image. Cosign 2.x kennt als `--type` nur die SBOM-Standard-Namen `spdx`, `cyclonedx` oder `syft` — nicht das Datei-Format. Das von `syft -o spdx-json` erzeugte File ist SPDX im JSON-Encoding, also `--type spdx`.

Der `cosign login`-Schritt nutzt dasselbe `FORGEJO_PACKAGE_REGISTRY_TOKEN`
mit `${CI_REPO_OWNER}` als Username.

**SBOM für das Helm-Chart wird derzeit nicht erzeugt.** Die im Chart
verwendeten Komponenten (Templates, Helper, Werte) bestehen ausschließlich
aus Quelldateien dieses Repos und referenzieren die beiden bereits per
Image-SBOM erfassten Container-Images. Wer ein dediziertes Chart-SBOM
braucht, kann `syft dir:charts/knusperkiste -o spdx-json` ergänzen — diese
Erweiterung ist hier zu dokumentieren, wenn sie kommt.

## Image-Signing

**Vorerst nicht implementiert.** Im Heimnetz-Setup ohne Verifikationsschritt
(Admission Controller mit Cosign-Policy o. ä.) bringt eine Signatur ohne
Verifikation keinen Mehrwert. Wenn später Cosign-Signing eingeführt wird,
ist hier das Schlüssel- bzw. Keyless-Setup zu beschreiben.

## Chart.yaml-Versionierung

Das Helper-Script `scripts/ci/set-chart-version.sh` ist die einzige Quelle
der Wahrheit für Chart.yaml-Updates. Verhalten (vollständig durch
Bats-Tests abgedeckt, siehe `tests/ci/set-chart-version.bats`):

| Event | `--branch` / `--tag` | `Chart.appVersion` | `Chart.version` |
|---|---|---|---|
| `tag v<semver>` | `--tag v<semver>` | `<semver>` | `<semver>` |
| `push` | `--branch main` | `<sha7>` | unverändert |
| `push` | `--branch <other>` | unverändert | unverändert |
| `pull_request` / `manual` / leer | — | unverändert | unverändert |

Das Script benutzt `yq -i` für die In-Place-Editierung. `yq` ist im
Step-Image (`alpine:3.20` mit `apk add yq`) nachinstalliert.

## Helm-Chart-Push

* **Format:** OCI.
* **Registry:** `oci://git.k8s.risthaus.casa/risthauscasa` (Pfad lowercase, hardcoded) — das vollständige Chart-Artefakt landet damit unter `oci://git.k8s.risthaus.casa/risthauscasa/knusperkiste`. Forgejos OCI-Pfad ist case-sensitive; `${CI_REPO_OWNER}` liefert mit `RisthausCasa` Großbuchstaben und ist daher nur als **Login-Username** geeignet (dort akzeptiert Forgejo case-insensitiv), nicht als URL-Bestandteil.
* **Login:** `helm registry login git.k8s.risthaus.casa --username "$CI_REPO_OWNER" --password-stdin`, mit dem `FORGEJO_PACKAGE_REGISTRY_TOKEN` als Passwort.
* **Push-Befehl:** `helm push .ci/dist/knusperkiste-*.tgz oci://git.k8s.risthaus.casa/risthauscasa`. Der `*`-Glob fängt genau eine Datei, weil `helm package` pro Lauf genau ein `.tgz` erzeugt.

## OpenAPI-Drift-Check

Die Pipeline `openapi-check.yaml` realisiert die in
[web-frontend.md](web-frontend.md), Sektion „OpenAPI-Typen-Generierung",
geforderte CI-Logik:

1. Service-Container `mariadb:11` mit den DB-Credentials, die der Backend-Container später erwartet.
2. Backend bauen (`pnpm run build` in `backend/`).
3. Backend im Vordergrund-Step im Hintergrund starten (`node dist/server.js &`); auf `/readyz` warten (60×1 s, deckt das Backend-Startup-Backoff ab).
4. `curl /docs/json > frontend/openapi.json` — Pfad ist bewusst `/docs/json` (Default des `@fastify/swagger-ui`-Plugins, siehe „Hinweis: OpenAPI-Endpoint-Pfad" in `web-frontend.md`).
5. `pnpm api:generate` regeneriert `frontend/src/api/generated.ts`.
6. `git diff --exit-code -- frontend/openapi.json frontend/src/api/generated.ts` schlägt fehl, wenn das committete Set vom regenerierten Set abweicht.

Damit erkennt der Check sowohl Backend-OpenAPI-Änderungen als auch
fehlende Re-Runs des Frontend-Generators.

## Quality-Gates

Hart erzwungen:

* **Lint.** Backend, Frontend und Chart-Lint scheitern bei jedem Lint-Verstoß.
* **Typecheck.** Backend und Frontend.
* **Coverage.** Backend und Frontend nutzen `pnpm test:coverage`, das per `coverage.thresholds` in den jeweiligen `vitest.config.ts` ≥ 95 % Line- und Branch-Coverage erzwingt — der Befehl exit ≠ 0, sobald die Schwelle unterschritten wird. Keine separate CI-Logik nötig.
* **Helm-Unittest.** `helm unittest charts/knusperkiste` (Plugin `helm-unittest 1.0.3`) muss alle Test-Suites grün haben. Das Plugin-Tag `1.0.3` ist auf Docker Hub nur in Kombination mit Helm 3.18.6 oder 3.19.0 publiziert; der Workflow zieht `helmunittest/helm-unittest:3.19.0-1.0.3`. Aus diesem Grund laufen `helm-lint`, `helm-package` und `helm-push` ebenfalls auf `alpine/helm:3.19.0` (eine einzige Helm-Version pro Pipeline-Lauf, keine Drift zwischen Lint- und Packaging-Step).
* **Kubeconform.** Gerenderter Output von `helm template` muss gegen Kubernetes 1.27.0 schemavalidiert sein (`-strict`).
* **OpenAPI-Drift.** Siehe oben; `git diff --exit-code` ist das Gate.
* **Bundle-Budget.** `pnpm size` (size-limit) im Frontend; harte Obergrenze ist in `frontend/.size-limit.json` definiert (siehe [web-frontend.md](web-frontend.md), Sektion „Performance & Bundle-Budget").
* **Bats.** Helper-Script-Tests laufen im `bats/bats:latest`-Image; jeder Fehlschlag bricht die Pipeline. Coverage-Messung der Scripts erfolgt lokal über `kcov --include-path=scripts/ci /tmp/kcov-out bats tests/ci/`; aktueller Stand: `compute-image-tags.sh` 100 %, `set-chart-version.sh` 97 % (die zwei nicht-abgedeckten Zeilen sind die mit `untested(bash-entrypoint)` markierten direkten Aufruf-Branches). Im CI wird derzeit nur `bats` ausgeführt, ohne kcov-Run; das Script-Modell ist klein genug, dass Pflicht-Coverage über die lokal verifizierten Werte abgedeckt ist. Eine kcov-CI-Integration wird ergänzt, wenn die Helper-Script-Anzahl wächst.

Nicht-blockierend (Reporting):

* **Trivy.** Image-Scan, siehe „Container-Scan (Trivy)".

Nicht implementiert:

* **kind-basierter Smoke-Deploy.** Bewusst weggelassen; `kubeconform` plus die unit-getesteten Helm-Templates decken die Strukturqualität ausreichend ab. Kommt der Smoke-Deploy später, wird er hier dokumentiert (kind cluster create + helm install + Probe-Checks).

## Artefakte

* **Coverage** (Backend, Frontend): jeweils `coverage/` neben dem Build-Output. Lokal lesbar; im CI wird der Output über die Standard-Vitest-Reporter (lcov + JSON) erzeugt. Eine zusätzliche Hochladung an einen Forgejo-Artefakt-Endpoint ist derzeit **nicht** konfiguriert; Coverage gilt als Gate-Information, nicht als Long-Term-Artefakt.
* **Trivy-Reports** (`artifacts/trivy-*.txt`) und **SBOMs** (`artifacts/sbom-*.spdx.json`) werden je Pipeline-Lauf in den Workspace geschrieben. Forgejo-/Woodpecker-Artefakt-Upload ist Server-Konfiguration und nicht Teil dieses Workflows.

## Status-Reporting

Woodpecker meldet pro Pipeline genau einen Status an Forgejo (Default).
Mit dem Multi-Pipeline-Setup gibt es damit für jeden Push vier Stati:
`lint`, `openapi-check`, `build-images`, `chart`. Reviewer sehen direkt,
welche Stage rot ist; PRs werden ohne grünes `lint`+`openapi-check` nicht
mergebar.

PR-Kommentare mit Coverage- oder Trivy-Summaries werden nicht erzeugt
(würde ein zusätzliches Forgejo-API-Token mit Kommentar-Recht
erfordern, das die Spec ausschließt).

## Secrets

| Name | Typ | Genutzt von | Zweck |
|---|---|---|---|
| `FORGEJO_PACKAGE_REGISTRY_TOKEN` | Woodpecker-Secret (Repo- oder Org-Scope) | `build-images.yaml`, `chart.yaml` | Authentifiziert Pushes in die Forgejo Container Registry und in die Forgejo OCI Helm Registry. **Einziges** Secret im Workflow. |

Der Username für beide Push-Pfade kommt nicht aus einem Secret, sondern aus
der Woodpecker-eingebauten Variable `${CI_REPO_OWNER}` — der Forgejo-
Repository-Owner ist öffentlich.

`FORGEJO_PACKAGE_REGISTRY_TOKEN` muss Push-Recht für beide Registry-Pfade
haben (Container Registry und Helm/OCI Package Registry). Ist dies nicht
der Fall, scheitern die Push-Steps mit einem 401/403 — beides ist im
Forgejo-Token-Setup zu prüfen.

## Tooling-Versionen (gepinnt)

Alle Versions-Pins der Workflow-Steps sind hier zentral aufgelistet. Wer
eine Version ändert, ändert beide Stellen (YAML + diese Tabelle):

| Tool | Version | Image / Quelle | Begründet durch |
|---|---|---|---|
| Node.js | 22 (alpine) | `node:22-alpine` | siehe `backend.md` und `web-frontend.md` (Sektion „Container") |
| pnpm | **`10.33.2`** | aktiviert per `corepack prepare pnpm@10.33.2 --activate` | reproduzierbar (kein `@latest`); pnpm 11 verschärft Behandlung von ignorierten Postinstall-Scripts und ist mit aktuellem Lockfile/Setup nicht ohne weitere Eingriffe nutzbar |
| Helm | **`3.19.0`** | `alpine/helm:3.19.0` (für `helm-lint`, `helm-package`, `helm-push`) | gleiche Helm-Version in Lint-, Unittest- und Packaging-Pfad → keine Drift |
| helm-unittest | **`1.0.3`** | `helmunittest/helm-unittest:3.19.0-1.0.3` | Plugin-Tag `1.0.3` ist ausschließlich mit Helm `3.18.6` und `3.19.0` veröffentlicht |
| kubeconform | **`v0.6.7-alpine`** | `ghcr.io/yannh/kubeconform:v0.6.7-alpine`; das Binary liegt im Image als **`/kubeconform`** und wird per absolutem Pfad aufgerufen (kein `PATH`-Eintrag) | upstream Image-Layout |
| docker-buildx-Plugin | `5.2.0` | `woodpeckerci/plugin-docker-buildx:5.2.0` | gepinnt in `build-images.yaml` |
| Trivy | `0.56.2` | `aquasec/trivy:0.56.2` | Reporting-only Scan |
| syft | `1.18.1` | per `install.sh` aus Anchore-Release | SBOM-Erzeugung |
| cosign | `2.4.1` | binary-Download aus sigstore-Release | SBOM-Attach |
| MariaDB (Service) | `11` | `mariadb:11` | OpenAPI-Drift-Check |

### pnpm-Store-Layout

Beide Komponenten (`backend/`, `frontend/`) enthalten ein eigenes
`.npmrc` mit `store-dir=.pnpm-store`. Der pnpm-Content-Addressable-Store
liegt damit innerhalb des Workspaces und nicht unter
`/root/.local/share/pnpm`. Das ist eine Reaktion auf eine sporadische
`ENOENT: ... mkdir` während `pnpm install --frozen-lockfile` im CI
(Race zwischen Symlink-Erzeugung und Verzeichnis-Propagierung über
Volume-Grenzen). `.pnpm-store/` ist in den jeweiligen `.gitignore`
ausgeschlossen.

## Lokale Validierung

Die Werkzeuge zur Validierung werden im Repo nicht installiert; sie
werden vom Entwickler bereitgestellt. Empfohlene Versionen sind in
Klammern angegeben.

| Aufgabe | Befehl |
|---|---|
| Workflow-Syntax | `woodpecker-cli lint --plugins-privileged 'woodpeckerci/plugin-docker-buildx:5.2.0' .woodpecker/` |
| Bats-Tests | `bats tests/ci/` |
| Bats-Tests + Coverage | `kcov --include-path=scripts/ci /tmp/kcov-out bats tests/ci/` |
| Helm-Lint | `helm lint charts/knusperkiste -f charts/knusperkiste/ci/lint-values.yaml` |
| Helm-Unittest | `helm unittest charts/knusperkiste` |
| Kubeconform-Render | `helm template knusperkiste charts/knusperkiste -f charts/knusperkiste/ci/lint-values.yaml \| kubeconform -strict -kubernetes-version 1.27.0 -summary` |

Alle Befehle laufen ohne Cluster und ohne Netzwerk außer für Image-Pulls.

## Verbindung zu globalen Coding-Regeln

Diese Datei ist normativ. Die globalen Regeln aus
[../../AGENTS.md](../../AGENTS.md) gelten zusätzlich:

* **Sprache.** YAML-Schlüssel, Step-Namen, Helper-Scripts, Bats-Tests und Kommentare sind **englisch**. Diese Markdown-Datei ist deutsch.
* **Tests pro Codepfad.** Helper-Scripts sind in Bats getestet; ≥ 95 % Line/Branch-Coverage über `kcov` lokal verifiziert (siehe „Quality-Gates → Bats"). Workflow-YAML selbst wird per `woodpecker-cli lint` validiert; YAML hat keine Verzweigungslogik im Sinne der Coverage-Regel — das `when`-Filter-Verhalten ist über die in dieser Datei dokumentierte Trigger-Tabelle nachvollziehbar.
* **Untested Code.** Direkter Aufruf-Branch der Helper-Scripts (`if [[ "${BASH_SOURCE[0]}" == "$0" ]]; then main "$@"; fi`) ist mit `untested(bash-entrypoint)` markiert; die Begründung steht im jeweiligen Script.
* **Nachfragen statt raten.** Punkte aus „Offene Fragen" dürfen Agents nicht eigenmächtig entscheiden.

## Offene Fragen

* **Multi-Arch-Builds (arm64).** Wenn Knusperkiste auf arm64-Nodes laufen soll (z. B. Raspberry-Pi-Cluster), muss `platforms: linux/amd64,linux/arm64` im Build-Plugin gesetzt und QEMU-Setup im Runner ergänzt werden. Build-Zeit verdoppelt sich grob.
* **pnpm-Cache.** Aktuell installiert jede Pipeline frisch. Wenn die Build-Zeiten zu schmerzhaft werden, ist ein Cache-Plugin (S3-kompatibel) zu konfigurieren — Voraussetzung: ein Bucket im Cluster und passende Secrets.
* **Trivy als Gate.** Sobald wir eine Patch-Disziplin etabliert haben, soll der Trivy-Step blockierend werden (`failure: cancel`). Die Schwelle (`--exit-code 1` plus Severity-Liste) ist hier zu dokumentieren.
* **Image-Signing.** Cosign-Signing wird einführbar, wenn ein Cluster-seitiger Verifikationsschritt (Admission Controller) entsteht. Schlüssel-Setup oder Keyless-Setup wird dann hier beschrieben.
* **Smoke-Deploy.** kind-basierter End-to-End-Apply nach dem Chart-Build ist bewusst nicht implementiert. Eine spätere Einführung würde unter `.woodpecker/smoke.yaml` ergänzt und dort die Sequenz `kind cluster create → DB-Mock-Pod → helm install → /readyz, /healthz.txt` durchlaufen.
* **Pre-Release-Tags.** `v1.4.0-rc1` o. ä. werden derzeit als ungültig abgelehnt. Wenn sie genutzt werden sollen, muss die Validierung in `set-chart-version.sh` und `compute-image-tags.sh` erweitert und hier dokumentiert werden — inklusive Tag-Strategie für `latest` (üblicherweise: kein `latest` auf Pre-Releases).
* **Forgejo-Artefakt-Upload.** Trivy- und SBOM-Dateien liegen aktuell nur im Workspace. Sobald Forgejo-Artefakt-API genutzt wird, ist hier zu beschreiben, welche Datei wohin hochgeladen wird.
* **`cosign attach sbom` ist deprecated.** Cosign 2.x markiert `attach sbom` als veraltet und entfernt den Befehl voraussichtlich nach Februar 2024 (siehe `https://github.com/sigstore/cosign/issues/2755`). Ersatz ist `cosign attest --predicate <sbom> --type <spdxjson|cyclonedx>` (mit Signing-Key oder Keyless). Solange wir kein Image-Signing eingeführt haben (siehe vorhergehender Punkt), bleibt `attach sbom` der pragmatische Weg. Wenn `attach sbom` aus einem cosign-Update verschwindet, ist hier auf `cosign attest` umzustellen.
