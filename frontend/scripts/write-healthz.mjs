// web-frontend.md §Healthcheck: emit dist/healthz.txt after the Vite build
// so nginx serves /healthz.txt as a static asset for k8s probes.
import { writeFileSync, mkdirSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const target = resolve(__dirname, '..', 'dist', 'healthz.txt');
mkdirSync(dirname(target), { recursive: true });
writeFileSync(target, 'ok');
process.stdout.write('wrote ' + target + '\n');
