{{/*
Expand the name of the chart.
*/}}
{{- define "knusperkiste.name" -}}
{{- default .Chart.Name .Values.nameOverride | trunc 63 | trimSuffix "-" -}}
{{- end -}}

{{/*
Fully qualified app name. Truncated to 63 chars (DNS-1123 limit on resource
names). If fullnameOverride is set it wins outright. Otherwise we combine
release name and chart name, collapsing duplicates.
*/}}
{{- define "knusperkiste.fullname" -}}
{{- if .Values.fullnameOverride -}}
{{- .Values.fullnameOverride | trunc 63 | trimSuffix "-" -}}
{{- else -}}
{{- $name := default .Chart.Name .Values.nameOverride -}}
{{- if contains $name .Release.Name -}}
{{- .Release.Name | trunc 63 | trimSuffix "-" -}}
{{- else -}}
{{- printf "%s-%s" .Release.Name $name | trunc 63 | trimSuffix "-" -}}
{{- end -}}
{{- end -}}
{{- end -}}

{{/*
Component-scoped fullname (e.g. "<release>-knusperkiste-backend").
*/}}
{{- define "knusperkiste.componentFullname" -}}
{{- $top := index . 0 -}}
{{- $component := index . 1 -}}
{{- printf "%s-%s" (include "knusperkiste.fullname" $top) $component | trunc 63 | trimSuffix "-" -}}
{{- end -}}

{{/*
Chart label, e.g. "knusperkiste-0.1.0". Plus signs (build metadata) are not
allowed in label values, so we replace them with underscores.
*/}}
{{- define "knusperkiste.chart" -}}
{{- printf "%s-%s" .Chart.Name .Chart.Version | replace "+" "_" | trunc 63 | trimSuffix "-" -}}
{{- end -}}

{{/*
Common labels shared by every resource. The "version" label tracks
.Chart.AppVersion and changes on every application release; for that reason
it must NOT appear in selectors (selectors are immutable in Deployments).
*/}}
{{- define "knusperkiste.labels" -}}
{{- $top := index . 0 -}}
{{- $component := index . 1 -}}
helm.sh/chart: {{ include "knusperkiste.chart" $top }}
{{ include "knusperkiste.selectorLabels" (list $top $component) }}
app.kubernetes.io/version: {{ $top.Chart.AppVersion | quote }}
app.kubernetes.io/managed-by: {{ $top.Release.Service }}
app.kubernetes.io/part-of: knusperkiste
{{- end -}}

{{/*
Selector labels. Stable across upgrades — never include version or chart here.
*/}}
{{- define "knusperkiste.selectorLabels" -}}
{{- $top := index . 0 -}}
{{- $component := index . 1 -}}
app.kubernetes.io/name: {{ include "knusperkiste.name" $top }}
app.kubernetes.io/instance: {{ $top.Release.Name }}
app.kubernetes.io/component: {{ $component }}
{{- end -}}

{{/*
Resolve the ServiceAccount name for a component. If the component opted in
to creating one, the chart-managed name is returned; otherwise the explicit
override is returned (defaulting to "default" if blank).

Usage: include "knusperkiste.serviceAccountName" (list . "backend")
*/}}
{{- define "knusperkiste.serviceAccountName" -}}
{{- $top := index . 0 -}}
{{- $component := index . 1 -}}
{{- $cfg := index $top.Values $component "serviceAccount" -}}
{{- if $cfg.create -}}
{{- default (include "knusperkiste.componentFullname" (list $top $component)) $cfg.name -}}
{{- else -}}
{{- default "default" $cfg.name -}}
{{- end -}}
{{- end -}}

{{/*
Build a container image reference following the precedence
  digest > tag > .Chart.AppVersion
- If image.digest is non-empty, the reference is "<repository>@<digest>"
  and image.tag is ignored.
- Otherwise the tag is image.tag, falling back to .Chart.AppVersion when blank.

Usage: include "knusperkiste.image" (dict "image" .Values.backend.image "appVersion" .Chart.AppVersion)
*/}}
{{- define "knusperkiste.image" -}}
{{- $image := .image -}}
{{- if $image.digest -}}
{{- printf "%s@%s" $image.repository $image.digest -}}
{{- else -}}
{{- $tag := default .appVersion $image.tag -}}
{{- printf "%s:%s" $image.repository $tag -}}
{{- end -}}
{{- end -}}
