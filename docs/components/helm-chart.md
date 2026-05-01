# Helm Chart

Diese Datei beschreibt das Helm Chart für das Deployment von Knusperkiste. Sie
ist normativ — Agents müssen sich an die hier dokumentierten Festlegungen
halten und diese Datei beim Treffen neuer Entscheidungen aktualisieren.

## Zweck und Verantwortlichkeiten

Das Chart deployt die Knusperkiste-Anwendung als Ganzes in einen Kubernetes-Cluster. Es ist ein **einzelnes Application-Chart** und enthält:

* Ein `Deployment` für das **Backend** (Node.js / Fastify, siehe [backend.md](backend.md)).
* Ein `Deployment` für das **Frontend** (statisches SPA hinter nginx, siehe [web-frontend.md](web-frontend.md)).
* Je einen `Service` (`ClusterIP`) für Backend und Frontend.
* Ein `Ingress`-Object, das Backend und Frontend hinter einem gemeinsamen Hostnamen routet.

Was das Chart **nicht** enthält:

* Keine Datenbank. MariaDB wird extern betrieben; Connection-Daten kommen über einen referenzierten Kubernetes-Secret (siehe „Secrets").
* Keine Ingress-Controller. Ein bereits laufender Default-Ingress-Controller wird vorausgesetzt.
* Kein OpenTelemetry-Collector. Wer Telemetry will, deployt einen Collector separat (z. B. via offiziellem `opentelemetry-collector`-Helm-Chart) und reicht dessen Endpoint in `values.backend.otel.endpoint`.
* Keine `PersistentVolumeClaim`-Templates. Das Chart benötigt keine persistente Storage; flüchtige Verzeichnisse werden über `emptyDir` bereitgestellt.
* Keine `HorizontalPodAutoscaler`, keine `PodDisruptionBudget`, keine `NetworkPolicy`.

## Pfad im Repo

Das Chart liegt unter `charts/knusperkiste/`.

```
charts/
  knusperkiste/
    Chart.yaml
    values.yaml
    values.schema.json
    templates/
      _helpers.tpl
      deployment-backend.yaml
      deployment-frontend.yaml
      service-backend.yaml
      service-frontend.yaml
      ingress.yaml
      NOTES.txt
      serviceaccount-backend.yaml
      serviceaccount-frontend.yaml
    tests/
      <helm-unittest-Spezifikationen>
    .helmignore
```

`NOTES.txt` ist bewusst knapp gehalten und englisch (Operator-Text): sie druckt den konfigurierten Ingress-Host und erinnert daran, dass der DB-Connection-Secret unter dem konfigurierten Namen mit den fünf Default-Keys (oder den über `secretKeys` umbenannten Keys) im Namespace existieren muss.

## Chart-Metadaten

* **Chart-Name:** `knusperkiste`
* **`apiVersion`:** `v2` (Helm 3)
* **`type`:** `application`
* **`Chart.version`:** SemVer, verfolgt das Chart selbst (Template- und `values`-Schema-Änderungen). Wird **manuell** in `Chart.yaml` gepflegt. Reine Chart-Anpassungen (z. B. neue Probe-Konfiguration) erhöhen `Chart.version`, ohne `appVersion` zu berühren.
* **`Chart.appVersion`:** SemVer oder Git-Kurz-SHA, verfolgt die Anwendungs-Version (Backend- und Frontend-Image-Tag). Wird **vom Woodpecker-Workflow** geschrieben (siehe [woodpecker-workflow.md](woodpecker-workflow.md)):
  * Bei einem semver-Git-Tag setzt der Workflow `Chart.appVersion` und `Chart.version` auf diesen Tag (Release).
  * Bei Pushes auf `main` setzt der Workflow `Chart.appVersion = <sha>`, `Chart.version` bleibt unverändert (kein Chart-Release).
* **`description`:** `Knusperkiste — Rezeptverwaltung für AirFryer`
* **`keywords`:** `[recipes, airfryer]`
* **`sources`:** `[https://git.k8s.risthaus.casa/risthauscasa/knusperkiste]`
* **`maintainers`:** `[{ name: risthauscasa, url: https://git.k8s.risthaus.casa/risthauscasa/knusperkiste }]` — keine persönliche E-Mail.

Weitere Annotations (z. B. `artifacthub.io/*`) werden nicht gepflegt; das Chart wird nur in der internen Forgejo Package Registry veröffentlicht.

## Zielumgebung

* **Kubernetes-Mindestversion:** **1.27**. Das Chart verwendet ausschließlich stabile APIs (`apps/v1`, `networking.k8s.io/v1`, `v1`). Ältere Cluster werden nicht unterstützt.
* **Cluster-Voraussetzungen:**
  * Ein als Default markierter Ingress-Controller ist installiert und übernimmt das Routing für alle Ingresse ohne explizite `ingressClassName`. Das Chart setzt im Default keine `ingressClassName` und keine controller-spezifischen Annotations.
  * Der Ingress-Controller terminiert TLS global mit einem eigenen Default-Zertifikat. Das Chart erzeugt **keinen** `tls`-Block im Ingress-Object und konfiguriert keine HTTPS-Redirects — beides liegt im Verantwortungsbereich des Controllers.
  * Eine erreichbare MariaDB (siehe [backend.md](backend.md), Sektion „Persistenz") sowie ein Kubernetes-`Secret` mit den DB-Connection-Daten (siehe „Secrets") existieren im selben Namespace.

## Werte (`values.yaml`)

`values.yaml` ist strukturiert nach Komponenten. Alle Defaults sind so gewählt, dass das Chart in einem Heimnetz-Cluster mit Default-Ingress-Controller und einer extern bereitgestellten MariaDB ohne weitere Anpassungen funktioniert — bis auf den Pflicht-Wert `backend.database.existingSecret`, den der Operator setzen muss.

### Top-Level

| Key | Typ | Default | Beschreibung |
|---|---|---|---|
| `imagePullSecrets` | Liste | `[]` | Wird in beide Pod-Specs eingesetzt. Default leer, weil die Forgejo-Registry anonymen Pull erlaubt. Wenn die Registry später Auth verlangt, trägt der Operator hier eine Liste von `Secret`-Namen vom Typ `kubernetes.io/dockerconfigjson` ein. Das Chart erzeugt diese Secrets nicht selbst. |
| `nameOverride` | String | `""` | Standardes Helm-Pattern; überschreibt den von `Chart.Name` abgeleiteten Namen. |
| `fullnameOverride` | String | `""` | Standardes Helm-Pattern; überschreibt den vollständigen Release-Namen. |

### `ingress`

| Key | Typ | Default | Beschreibung |
|---|---|---|---|
| `host` | String | `knusperkiste.k8s.risthaus.casa` | Hostname unter dem die Anwendung erreichbar ist. Wird in der einzigen `rule` des Ingress als `host` gesetzt. |
| `className` | String | `""` | Optional. Wenn gesetzt, wird `ingressClassName` im Ingress-Object explizit gefüllt; sonst greift der Cluster-Default-Controller. |
| `annotations` | Map | `{}` | Zusätzliche Annotations am Ingress-Object. Default leer — controller-spezifische Annotations sind keine Chart-Annahme. |

Das Routing selbst (Pfade, Service-Targets) ist **nicht** über `values` konfigurierbar — siehe „Networking" und „Ingress-Routing".

### `backend`

| Key | Typ | Default | Beschreibung |
|---|---|---|---|
| `replicaCount` | Integer | `1` | **Hart auf 1.** Werte ungleich 1 werden vom `values.schema.json` (`const: 1` an `/backend/replicaCount`) mit klarer Fehlermeldung abgelehnt — `helm install`, `helm upgrade` und `helm template` führen das Schema gleichermaßen aus. Begründung: Backend führt Migrations beim Start aus; mehrere Pods, die parallel starten, können Race-Conditions auf der Migration-Tabelle erzeugen. |
| `image.repository` | String | `git.k8s.risthaus.casa/risthauscasa/knusperkiste-backend` | |
| `image.tag` | String | `""` | Bei leerem Wert fällt das Template auf `.Chart.AppVersion` zurück. |
| `image.digest` | String | `""` | Optional. Wenn gesetzt, wird das Image als `repository@digest` referenziert; `tag` wird ignoriert. |
| `image.pullPolicy` | String | `IfNotPresent` | |
| `database.existingSecret` | String | `""` | **Pflicht.** Name eines existierenden `Secret` im selben Namespace, der die DB-Connection-Daten enthält. Das Chart erzeugt diesen Secret nicht. Leerer Wert wird vom `values.schema.json` (`minLength: 1` an `/backend/database/existingSecret`) mit klarer Fehlermeldung abgelehnt. |
| `database.secretKeys.host` | String | `host` | Key im Secret, unter dem `KK_DB_HOST` zu finden ist. |
| `database.secretKeys.port` | String | `port` | Key im Secret für `KK_DB_PORT`. |
| `database.secretKeys.name` | String | `name` | Key im Secret für `KK_DB_NAME`. |
| `database.secretKeys.user` | String | `user` | Key im Secret für `KK_DB_USER`. |
| `database.secretKeys.password` | String | `password` | Key im Secret für `KK_DB_PASSWORD`. |
| `http.port` | Integer | `3000` | Container-Port, wird auch als `KK_PORT` gesetzt. |
| `http.host` | String | `0.0.0.0` | `KK_HOST`. |
| `http.bodyLimitBytes` | Integer | `1048576` | `KK_HTTP_BODY_LIMIT_BYTES` (1 MiB). |
| `logging.level` | String | `info` | `KK_LOG_LEVEL`. |
| `pool.min` | Integer | `1` | `KK_DB_POOL_MIN`. |
| `pool.max` | Integer | `10` | `KK_DB_POOL_MAX`. |
| `pool.connectTimeoutMs` | Integer | `10000` | `KK_DB_CONNECT_TIMEOUT_MS`. |
| `pool.idleTimeoutMs` | Integer | `30000` | `KK_DB_IDLE_TIMEOUT_MS`. |
| `otel.endpoint` | String | `""` | Wenn leer, wird **keine** der `OTEL_*`-ENV-Variablen in die Pod-Spec geschrieben. Wenn gesetzt, werden `OTEL_EXPORTER_OTLP_ENDPOINT`, `OTEL_EXPORTER_OTLP_PROTOCOL` und `OTEL_SERVICE_NAME` gesetzt. |
| `otel.protocol` | String | `http/protobuf` | `OTEL_EXPORTER_OTLP_PROTOCOL`. Wird nur gesetzt, wenn `endpoint` nicht leer ist. |
| `otel.serviceName` | String | `knusperkiste-backend` | `OTEL_SERVICE_NAME`. Wird nur gesetzt, wenn `endpoint` nicht leer ist. |
| `extraEnv` | Liste | `[]` | Standard-K8s-`env`-Format (`[{ name, value }]` oder `[{ name, valueFrom }]`). Erlaubt zukünftige Variablen ohne Chart-Anpassung. Letzter Eintrag gewinnt — der Operator kann damit auch Chart-gesetzte Variablen überschreiben. |
| `resources.requests.cpu` | String | `50m` | |
| `resources.requests.memory` | String | `128Mi` | |
| `resources.limits.cpu` | String | `500m` | |
| `resources.limits.memory` | String | `512Mi` | |
| `probes.liveness.periodSeconds` | Integer | `10` | |
| `probes.liveness.timeoutSeconds` | Integer | `2` | |
| `probes.liveness.failureThreshold` | Integer | `3` | |
| `probes.readiness.periodSeconds` | Integer | `5` | Schnell aus dem Service nehmen, wenn die DB ausfällt (siehe [backend.md](backend.md), „Im laufenden Betrieb"). |
| `probes.readiness.timeoutSeconds` | Integer | `2` | |
| `probes.readiness.failureThreshold` | Integer | `3` | |
| `probes.startup.periodSeconds` | Integer | `5` | |
| `probes.startup.timeoutSeconds` | Integer | `2` | |
| `probes.startup.failureThreshold` | Integer | `60` | ≈ 5 min Toleranz, deckt das DB-Backoff-Verhalten beim Start mehrfach ab. |
| `podAnnotations` | Map | `{}` | |
| `podLabels` | Map | `{}` | |
| `nodeSelector` | Map | `{}` | |
| `tolerations` | Liste | `[]` | |
| `affinity` | Map | `{}` | |

### `frontend`

| Key | Typ | Default | Beschreibung |
|---|---|---|---|
| `replicaCount` | Integer | `1` | Frei wählbar. Frontend ist stateless. |
| `image.repository` | String | `git.k8s.risthaus.casa/risthauscasa/knusperkiste-frontend` | |
| `image.tag` | String | `""` | Bei leerem Wert fällt das Template auf `.Chart.AppVersion` zurück. |
| `image.digest` | String | `""` | Optional, Vorrang vor `tag`. |
| `image.pullPolicy` | String | `IfNotPresent` | |
| `http.port` | Integer | `8080` | Container-Port, an dem nginx lauscht. |
| `resources.requests.cpu` | String | `10m` | |
| `resources.requests.memory` | String | `32Mi` | |
| `resources.limits.cpu` | String | `200m` | |
| `resources.limits.memory` | String | `128Mi` | |
| `probes.liveness.periodSeconds` | Integer | `10` | |
| `probes.liveness.timeoutSeconds` | Integer | `1` | |
| `probes.liveness.failureThreshold` | Integer | `3` | |
| `probes.readiness.periodSeconds` | Integer | `10` | |
| `probes.readiness.timeoutSeconds` | Integer | `1` | |
| `probes.readiness.failureThreshold` | Integer | `3` | |
| `probes.startup.periodSeconds` | Integer | `2` | |
| `probes.startup.timeoutSeconds` | Integer | `1` | |
| `probes.startup.failureThreshold` | Integer | `10` | ≈ 20 s Toleranz, nginx startet typischerweise in <1 s. |
| `podAnnotations` | Map | `{}` | |
| `podLabels` | Map | `{}` | |
| `nodeSelector` | Map | `{}` | |
| `tolerations` | Liste | `[]` | |
| `affinity` | Map | `{}` | |

### `values.schema.json`

Das Chart pflegt eine **`values.schema.json`** im JSON-Schema-Format, die alle oben dokumentierten Felder typisiert validiert (Typen, Wertebereiche, Pflichtangaben — insbesondere `backend.database.existingSecret`). `helm install`/`helm upgrade` lehnen abweichende `values` mit klarem Fehler ab. Schema-Änderungen gehen Hand in Hand mit `values.yaml`-Änderungen und mit dieser Doc-Sektion.

## Container Images

Beide Images werden vom Woodpecker-Workflow (siehe [woodpecker-workflow.md](woodpecker-workflow.md)) gebaut und in die Forgejo Container Registry gepusht. Default-Repositories:

* Backend: `git.k8s.risthaus.casa/risthauscasa/knusperkiste-backend`
* Frontend: `git.k8s.risthaus.casa/risthauscasa/knusperkiste-frontend`

Tag-Strategie ist in [backend.md](backend.md) und [web-frontend.md](web-frontend.md) festgelegt (`<sha>` immer, `<semver>` auf semver-Tags, `latest` nur auf `main`). Das Chart referenziert in Production einen festen Tag — entweder über `Chart.appVersion` (Default) oder über einen explizit gesetzten `image.tag` bzw. `image.digest`. `latest` ist explizit nicht für Production gedacht.

## Labels und Selectors

Das Chart folgt der Helm-/Kubernetes-Standard-Labelkonvention. Auf jedem Resource liegen die Common-Labels:

| Label | Wert |
|---|---|
| `helm.sh/chart` | `<chart-name>-<chart-version>` |
| `app.kubernetes.io/name` | `knusperkiste` (über `nameOverride` änderbar) |
| `app.kubernetes.io/instance` | `<release-name>` |
| `app.kubernetes.io/component` | `backend` oder `frontend` (für den Ingress: `ingress`) |
| `app.kubernetes.io/version` | `.Chart.AppVersion` |
| `app.kubernetes.io/managed-by` | `Helm` |
| `app.kubernetes.io/part-of` | `knusperkiste` |

`Deployment.spec.selector.matchLabels` und der Service-Selector verwenden ausschließlich die **drei stabilen** Labels `name`, `instance`, `component`. `version` und `chart` bleiben **außerhalb** des Selectors, weil Selectors in Deployments unveränderbar sind und ein neues Release sonst die alte ReplicaSet nicht mehr findet.

`backend.podLabels` / `frontend.podLabels` werden zusätzlich auf das Pod-Template gemerged.

## Networking

### Services

* **Backend-Service:** `ClusterIP`, Port `80`, `targetPort = backend.http.port` (Default 3000).
* **Frontend-Service:** `ClusterIP`, Port `80`, `targetPort = frontend.http.port` (Default 8080).

Beide Service-Typen sind **nicht** über `values` konfigurierbar. Externer Zugang läuft ausschließlich über den Ingress.

### Ingress-Routing

Das Routing ist im Template fest verdrahtet:

| Pfad | `pathType` | Backend |
|---|---|---|
| `/api` | `Prefix` | Backend-Service:80 |
| `/` | `Prefix` | Frontend-Service:80 |

Reihenfolge im Manifest: **Backend-Regel zuerst**. Damit greift bei Path-Match `/api/...` immer die Backend-Regel; alle anderen Pfade fallen auf den Frontend-Catch-All.

* `/livez` und `/readyz` werden **nicht** im Ingress freigegeben — sie sind ausschließlich für die kubelet-Probes über die Pod-IP gedacht.
* Es gibt **keinen** `tls`-Block im Ingress-Object. Der Default-Ingress-Controller terminiert TLS global mit seinem eigenen Zertifikat.
* Es gibt **keine** controller-spezifischen Annotations als Default. Wer welche braucht, setzt sie über `ingress.annotations`.

### NetworkPolicy

Das Chart enthält keine `NetworkPolicy`-Templates. Im Heimnetz-Setup ist das nicht erforderlich; eine zukünftige Erweiterung ist hier zu dokumentieren.

## Probes

Die Probe-Pfade sind **fest verdrahtet** und nicht über `values` konfigurierbar — sie sind in den Component-Docs normativ:

| Pod | Probe | Pfad |
|---|---|---|
| Backend | liveness | `/livez` |
| Backend | readiness | `/readyz` |
| Backend | startup | `/livez` (DB-unabhängig, deckt das Startup-Backoff ab) |
| Frontend | liveness | `/healthz.txt` |
| Frontend | readiness | `/healthz.txt` |
| Frontend | startup | `/healthz.txt` |

Das Timing pro Probe ist über `values.{backend,frontend}.probes.{liveness,readiness,startup}.{periodSeconds,timeoutSeconds,failureThreshold}` konfigurierbar; Defaults stehen oben in der `values.yaml`-Tabelle. `initialDelaySeconds` ist auf `0` festgelegt — der Bootstrap-Bereich wird durch die `startupProbe` abgedeckt. `successThreshold` bleibt auf dem K8s-Default `1`.

Die `startupProbe` für das Backend prüft bewusst `/livez` und **nicht** `/readyz`: Würde sie die DB-Erreichbarkeit prüfen, käme der Pod nie über die Startup-Phase hinaus, solange die DB im Backoff hängt. Sobald die `startupProbe` einmal erfolgreich war, übernehmen `livenessProbe` und `readinessProbe` — letztere ist der Punkt, an dem der Pod aus dem Service genommen wird, wenn die DB ausfällt.

## Migrations

Migrationen laufen beim Backend-Container-Start, **bevor** der HTTP-Server Anfragen annimmt. Details: siehe [backend.md](backend.md), Sektionen „Migrations" und „Verhalten bei Nichterreichbarkeit der Datenbank".

Das Chart unterstützt dieses Modell durch:

* **Harte `replicaCount=1`-Schranke** für das Backend — ausgeschlossen, dass zwei Pods gleichzeitig migrieren.
* **`Recreate`-Update-Strategy** für das Backend — beim Rolling-Update wird der alte Pod beendet, **bevor** der neue startet. Das Backend nimmt damit nie zwei Migration-Versuche parallel an.
* **Keine Helm-Hooks** für Migrationen. Migration-Code lebt ausschließlich im Backend-Image; ein separater Migration-Job würde Code und Konfiguration duplizieren.

Frontend-Updates verwenden hingegen `RollingUpdate` mit `maxSurge=1` und `maxUnavailable=0`, weil nginx stateless ist und ein Zero-Downtime-Update erlaubt — auch bei `replicaCount=1`.

## Rollback

`helm rollback` startet einen Pod mit der Image-Version der vorherigen Revision. Drizzle-Migrationen sind **forward-only**; ein Rollback auf eine ältere Schema-Version wird nicht unterstützt.

* Rollback ist sicher, wenn die Schema-Version der DB mit dem alten Image kompatibel ist (typisch unmittelbar nach einem Deployment).
* Wenn das alte Image ein älteres Schema erwartet, bleibt der Backend-Pod im `CrashLoopBackOff`. In diesem Fall gibt es zwei Wege: (a) erneut `helm upgrade` auf die neue Version, oder (b) DB manuell auf den passenden Schema-Stand zurücksetzen — letzteres ist außerhalb des Chart-Scopes.

Eine technische Schranke gegen riskante Rollbacks gibt es nicht; die Information lebt in dieser Doc.

## Secrets & Konfiguration

### DB-Connection-Secret

Das Chart erwartet einen vorab existierenden `Secret` im Namespace des Releases, dessen Name in `values.backend.database.existingSecret` steht. Das Chart erzeugt diesen Secret **nicht** und löscht ihn nicht; sein Lifecycle ist unabhängig vom Chart-Release.

Pflicht-Keys im Secret (Default-Mapping; über `values.backend.database.secretKeys.*` umbenennbar):

| Key | Backend-ENV | Bedeutung |
|---|---|---|
| `host` | `KK_DB_HOST` | DB-Hostname |
| `port` | `KK_DB_PORT` | DB-Port |
| `name` | `KK_DB_NAME` | Datenbank-Name |
| `user` | `KK_DB_USER` | DB-Benutzer |
| `password` | `KK_DB_PASSWORD` | DB-Passwort (Secret) |

Alle fünf Werte werden per `secretKeyRef` in die Backend-Pod-Spec injiziert. Der Connection-Block ist damit atomisch rotierbar: ein neuer Secret mit denselben fünf Keys ersetzt den alten, ein `kubectl rollout restart deployment/<release>-backend` lädt die neuen Werte.

### Pre-Flight-Check

Das Chart prüft die Existenz des Secrets **nicht** vor dem Render. Fehlt der Secret beim Pod-Start, lehnt Kubernetes den Pod-Start mit klarem Event (`CreateContainerConfigError`) ab; das Backend-ENV-Schema scheitert in derselben Phase, falls einer der Werte fehlt. Eine `lookup`-basierte Prüfung würde `helm template` (ohne Cluster) brechen und Tests verkomplizieren.

### Übrige Konfiguration

Alle weiteren Backend-ENV-Variablen (`KK_PORT`, `KK_HOST`, `KK_LOG_LEVEL`, `KK_HTTP_BODY_LIMIT_BYTES`, `KK_DB_POOL_*`, `OTEL_*`) werden als Plain-`env` direkt in die Pod-Spec geschrieben. Default-Werte aus [backend.md](backend.md) sind 1:1 in `values.yaml` übernommen; Operator überschreibt nur, was abweichen soll.

`extraEnv` erlaubt zusätzliche Variablen ohne Chart-Anpassung — der Eintrag wird nach den Chart-eigenen Variablen in die Pod-Spec geschrieben, sodass ein Eintrag mit gleichem `name` einen Chart-Default überschreiben kann.

`NODE_ENV=production` wird vom Chart fest gesetzt; abweichende Werte sind über `extraEnv` möglich, aber für Container-Betrieb in Production unüblich.

## Pod-Sicherheit

Beide Pods laufen mit strengen Default-Constraints:

* **PodSecurityContext:** `runAsNonRoot: true`, `seccompProfile.type: RuntimeDefault`.
* **ContainerSecurityContext:**
  * `allowPrivilegeEscalation: false`
  * `readOnlyRootFilesystem: true`
  * `capabilities.drop: [ALL]`
* **`runAsUser`/`runAsGroup`** stammen aus dem jeweiligen Image:
  * Backend: UID/GID `1000` (vom `node:22-alpine`-Base-Image bereitgestellter `node`-User).
  * Frontend: UID/GID `101` (`nginx`-User aus `nginx:alpine`). Das Frontend-Image ist so gebaut, dass nginx **vollständig** als non-root läuft (siehe [web-frontend.md](web-frontend.md), Sektion „Container-Image").
* **Volumes (Frontend):** `emptyDir`-Mounts auf `/var/cache/nginx` und `/var/run` sind notwendig, weil `readOnlyRootFilesystem: true` gilt; nginx schreibt dort temporäre Dateien und seine PID. Backend benötigt keinen Schreibzugriff zur Laufzeit und bekommt keine zusätzlichen Volumes.

Die Defaults sind konsistent mit dem Pod-Security-Standard `restricted` und über `values` im Bedarfsfall lockerbar (`values.{backend,frontend}.podSecurityContext`, `…containerSecurityContext`). Beide Felder sind als Maps spezifiziert und werden per **Deep-Merge** (`mergeOverwrite` über eine `deepCopy` des Defaults) auf die Chart-Defaults gelegt — der Operator kann damit einzelne Felder überschreiben (z. B. nur `runAsUser`), ohne den Rest neu deklarieren zu müssen.

### ServiceAccounts

Jede Komponente bekommt einen eigenen `ServiceAccount`. Default `serviceAccount.create: true`, `name: ""`. Das Chart leitet den Namen aus dem Release ab (`<release>-knusperkiste-{backend,frontend}`); der Operator kann ihn über `serviceAccount.name` überschreiben oder mit `serviceAccount.create: false` einen vorhandenen SA referenzieren.

Beide Pods setzen `automountServiceAccountToken: false` — weder Backend noch Frontend reden mit der Kubernetes-API, das API-Token im Pod ist überflüssig und unnötiger Angriffsvektor. Das Token-Mount-`false` sitzt am Pod (verbindlich) und zusätzlich am SA-Objekt (defense in depth).

## Update-Strategien

| Komponente | Strategy | Begründung |
|---|---|---|
| Backend | `Recreate` | Garantiert, dass nie zwei Pods gleichzeitig laufen → keine parallelen Migrationen. Kurze Downtime beim Update ist akzeptabel im Heimnetz. |
| Frontend | `RollingUpdate` mit `maxSurge=1`, `maxUnavailable=0` | Zero-Downtime-Updates auch bei `replicaCount=1`. nginx ist stateless. |

## Tests

Die globalen Test- und Coverage-Regeln aus [../../AGENTS.md](../../AGENTS.md) gelten sinngemäß auch für das Chart.

### Test-Stack

* **`helm lint charts/knusperkiste`** — Mindestmaß. Bricht bei strukturellen Problemen.
* **`helm-unittest`** (Helm-Plugin) — deklarative Snapshot- und Assertion-Tests pro Template, gegen mehrere `values`-Kombinationen. Test-Spezifikationen liegen unter `charts/knusperkiste/tests/`.
* **`helm template charts/knusperkiste | kubeconform -strict -kubernetes-version 1.27.0`** — Render-Smoke gefolgt von Schema-Validation gegen die Kubernetes-API. Bricht im CI, wenn das Chart Manifests rendert, die K8s 1.27 nicht akzeptieren würde.

### Test-Inhalt

Jede normative Aussage dieser Datei muss durch mindestens einen `helm-unittest`-Test abgedeckt sein. Tests, die eine Regel aus dieser Datei prüfen, referenzieren sie im Testnamen oder Kommentar (z. B. `helm-chart.md §Update-Strategien: Backend Recreate`, `helm-chart.md §Migrations: replicaCount=2 schlägt fehl`).

Pflicht-Test-Klassen — nicht abschließend:

* **Replica-Schranke:** `backend.replicaCount=1` rendert sauber; `=2` schlägt mit klarer `fail`-Message ab.
* **Pflicht-Secret:** Render ohne `backend.database.existingSecret` schlägt mit klarer `fail`-Message ab; mit gesetztem Wert rendert das Backend-Deployment fünf `valueFrom.secretKeyRef`-Einträge auf den konfigurierten Keys.
* **Secret-Key-Mapping:** `backend.database.secretKeys.host=DB_HOST` rendert die Backend-ENV `KK_DB_HOST` mit `secretKeyRef.key=DB_HOST`.
* **Ingress-Routing:** Die gerenderte Ingress-`rule` enthält genau zwei Pfade in der Reihenfolge `/api` (Backend-Service), `/` (Frontend-Service), beide `pathType: Prefix`. Der `host` entspricht `values.ingress.host`.
* **Probe-Pfade:** Backend-Probes treffen `/livez` (liveness, startup) und `/readyz` (readiness); Frontend-Probes treffen `/healthz.txt`.
* **Probe-Timing:** Default-Werte werden in der gerenderten Pod-Spec wiedergefunden; `values`-Overrides werden korrekt durchgereicht.
* **SecurityContext:** `runAsNonRoot: true`, `seccompProfile.type: RuntimeDefault`, `readOnlyRootFilesystem: true`, `allowPrivilegeEscalation: false`, `capabilities.drop: [ALL]` sind in beiden Deployments gesetzt.
* **Update-Strategy:** Backend rendert `strategy.type: Recreate`; Frontend rendert `strategy.type: RollingUpdate` mit `maxSurge=1`, `maxUnavailable=0`.
* **Image-Referenz:** `image.tag` leer → Image-Referenz endet auf `:<Chart.AppVersion>`. `image.tag` gesetzt → Tag wird verwendet. `image.digest` gesetzt → Image-Referenz ist `<repository>@<digest>`, unabhängig vom `tag`.
* **OTel-ENV:** Bei `backend.otel.endpoint=""` enthält die Backend-Pod-Spec **keine** `OTEL_*`-ENV-Variable. Bei gesetztem Endpoint sind `OTEL_EXPORTER_OTLP_ENDPOINT`, `OTEL_EXPORTER_OTLP_PROTOCOL`, `OTEL_SERVICE_NAME` vorhanden.
* **`extraEnv`:** Einträge in `backend.extraEnv` erscheinen in der Pod-Spec nach den Chart-eigenen Variablen.
* **Service-Typ und -Ports:** Beide Services sind `ClusterIP` mit Port 80 → korrekter `targetPort`.
* **Frontend-Volumes:** `emptyDir`-Mounts auf `/var/cache/nginx` und `/var/run` sind in der Frontend-Pod-Spec vorhanden.

### Coverage-Begriff für das Chart

Die Coverage-Regel ≥ 95 % aus AGENTS.md wird für das Helm-Chart wie folgt operationalisiert:

* **Jede Template-Verzweigung (`if`, `with`, `range`) hat mindestens einen Test, der den entsprechenden Pfad rendert.**
* **Jede über `values` konfigurierbare Stelle hat mindestens einen Test, der den Default-Pfad und einen Override-Pfad rendert.**
* Ungetestete Verzweigungen werden mit einem Kommentar `{{- /* untested(<reason>): <details> */ -}}` markiert; eine Begründung ist Pflicht.

Eine Tool-gestützte Prozentzahl entsteht damit nicht; der Test-Reviewer prüft die Vollständigkeit anhand der oben genannten Pflicht-Klassen und der Verzweigungen im Template.

### `helm test`-Hooks

Das Chart enthält **keine** `helm test`-Hooks. Cluster-seitige End-to-End-Tests laufen aus dem Frontend-Doc-E2E-Setup (Playwright gegen ein gebautes Image-Paar) und brauchen kein Chart-internes Pendant. Ein Smoke-Deploy gegen einen kind-Cluster wird im Woodpecker-Workflow geplant, ist aber kein Helm-Hook.

## Befehle

Für Lint und Template-Render wird die Fixture `charts/knusperkiste/ci/lint-values.yaml` gebraucht — sie liefert genau den Pflicht-Wert `backend.database.existingSecret`, alles andere nutzt Defaults. Sie ist über `.helmignore` aus dem gepackten Chart ausgeschlossen.

| Aufgabe | Befehl |
|---|---|
| Lint | `helm lint charts/knusperkiste -f charts/knusperkiste/ci/lint-values.yaml` |
| Unit-Tests | `helm unittest charts/knusperkiste` |
| Template-Render | `helm template knusperkiste charts/knusperkiste -f charts/knusperkiste/ci/lint-values.yaml` |
| Schema-Validation | `helm template knusperkiste charts/knusperkiste -f charts/knusperkiste/ci/lint-values.yaml \| kubeconform -strict -kubernetes-version 1.27.0` |
| Package | `helm package charts/knusperkiste` |
| Publish | siehe [woodpecker-workflow.md](woodpecker-workflow.md) |

## Verbindung zu globalen Coding-Regeln

Diese Datei ist normativ. Die globalen Regeln aus [../../AGENTS.md](../../AGENTS.md) gelten zusätzlich:

* **Sprache.** Template-Code, Bezeichner, Kommentare, Commit-Messages, Dateinamen sind **englisch**. End-User-sichtbare Texte gibt es im Chart praktisch nicht; falls eine `NOTES.txt` oder eine `fail`-Message für den Operator entsteht, bleibt sie englisch (Operator-Texte sind keine End-User-Texte).
* **Tests pro Codepfad.** Übersetzt in den Chart-Begriff oben („Coverage-Begriff für das Chart").
* **Nachfragen statt raten.** Punkte aus „Offene Fragen" dürfen Agents nicht eigenmächtig entscheiden.

## Offene Fragen

* **Ressourcen-Defaults.** Die Werte sind Startwerte. Wenn der Heim-Cluster im Betrieb andere Werte sinnvoller erscheinen lässt, sind die finalen Werte hier nachzutragen.
* **Probe-Timing-Defaults.** Wie oben — Startwerte; Anpassungen werden hier nachgezogen.
* **Smoke-Deploy im CI.** Ob der Woodpecker-Workflow einen kind-basierten Smoke-Deploy nach dem Chart-Build laufen lässt, wird im Workflow-Doc entschieden — diese Entscheidung beeinflusst den Test-Stack hier.
