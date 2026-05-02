// Verifies frontend/nginx.conf against the rules in
// docs/components/web-frontend.md §nginx-Konfiguration.
//
// The file is loaded by nginx as /etc/nginx/conf.d/default.conf, i.e. from
// inside the http context. Main-context-only directives (most prominently
// `pid`) MUST NOT appear or nginx aborts startup with
// `"<directive>" directive is not allowed here`. This is exactly the
// regression that took down v0.9.1's frontend pod, so it earns a guard.

import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const NGINX_CONF_PATH = resolve(__dirname, '..', '..', 'nginx.conf');
const config = readFileSync(NGINX_CONF_PATH, 'utf8');

// Strip comments only — preserves string literals so Cache-Control values
// remain inspectable. `code` is used for directive presence checks; for
// directive-name-only checks (`forbidden`, `listen`, …) we additionally
// blank out string literals into `bareCode` to avoid false positives where
// a directive name happens to appear inside a quoted value.
const code = config
  .split('\n')
  .map((line) => line.replace(/#.*$/, ''))
  .join('\n');
const bareCode = code
  .replace(/"[^"\n]*"/g, '""')
  .replace(/'[^'\n]*'/g, "''");

/** Match a directive at start of a (possibly indented) line. */
const directive = (name: string): RegExp =>
  new RegExp(`(^|\\n)\\s*${name}\\b`, 'm');

describe('frontend/nginx.conf', () => {
  it('does not declare main-context-only directives (web-frontend.md §nginx-Konfiguration)', () => {
    // These are valid only in the main context. Because the file is loaded
    // from the http context via `include /etc/nginx/conf.d/*.conf;`, any
    // occurrence makes nginx refuse to start.
    const forbidden = [
      'pid',
      'user',
      'worker_processes',
      'worker_rlimit_nofile',
      'daemon',
      'master_process',
      'events',
    ];
    for (const name of forbidden) {
      expect(bareCode, `directive "${name}" must not appear`).not.toMatch(
        directive(name),
      );
    }
  });

  it('listens on port 8080 (web-frontend.md §nginx-Konfiguration)', () => {
    expect(bareCode).toMatch(/\blisten\s+8080\b/);
  });

  it('defines an SPA fallback to index.html (web-frontend.md §nginx-Konfiguration)', () => {
    expect(bareCode).toMatch(/try_files\s+\$uri\s+\$uri\/\s+\/index\.html/);
  });

  it('disables server_tokens to suppress the nginx version banner', () => {
    expect(bareCode).toMatch(/\bserver_tokens\s+off\s*;/);
  });

  it('routes access and error logs to stdout/stderr (read-only root filesystem)', () => {
    expect(bareCode).toMatch(/access_log\s+\/dev\/stdout\b/);
    expect(bareCode).toMatch(/error_log\s+\/dev\/stderr\b/);
  });

  it('keeps cache and temp paths under /var/cache/nginx (helm-chart.md §Frontend-Volumes)', () => {
    // The Helm chart mounts /var/cache/nginx as emptyDir; every nginx
    // temp_path must live there, otherwise nginx hits EROFS at runtime.
    const tempDirectives = [
      'client_body_temp_path',
      'proxy_temp_path',
      'fastcgi_temp_path',
      'uwsgi_temp_path',
      'scgi_temp_path',
    ];
    for (const name of tempDirectives) {
      const match = bareCode.match(new RegExp(`${name}\\s+([^;\\s]+)\\s*;`));
      expect(match, `${name} must be set explicitly`).not.toBeNull();
      expect(match![1]).toMatch(/^\/var\/cache\/nginx(\/|$)/);
    }
  });

  it('caches index.html with no-cache and hashed assets immutably (web-frontend.md §nginx-Konfiguration)', () => {
    // index.html block: must declare Cache-Control: no-cache.
    const indexBlock = code.match(
      /location\s*=\s*\/index\.html\s*\{[^}]*\}/m,
    );
    expect(indexBlock, 'location = /index.html block missing').not.toBeNull();
    expect(indexBlock![0]).toMatch(/Cache-Control\s+"no-cache"/);

    // /assets/ block: must declare immutable + max-age=31536000.
    const assetsBlock = code.match(/location\s+\/assets\/\s*\{[^}]*\}/m);
    expect(assetsBlock, 'location /assets/ block missing').not.toBeNull();
    expect(assetsBlock![0]).toMatch(/max-age=31536000/);
    expect(assetsBlock![0]).toMatch(/\bimmutable\b/);
  });

  it('serves /healthz.txt as a static file (web-frontend.md §Healthcheck)', () => {
    const healthBlock = code.match(
      /location\s*=\s*\/healthz\.txt\s*\{[^}]*\}/m,
    );
    expect(healthBlock, 'location = /healthz.txt block missing').not.toBeNull();
    expect(healthBlock![0]).toMatch(/try_files\s+\$uri\s+=404/);
  });
});
