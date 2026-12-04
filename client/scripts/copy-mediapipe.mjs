// Copies the MediaPipe selfie-segmentation runtime (wasm + model) into public/ so photos can cut out backgrounds offline.
import { cpSync, existsSync, mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';

const require = createRequire(import.meta.url);
let src;
try { src = dirname(require.resolve('@mediapipe/selfie_segmentation/package.json')); } catch { console.warn('mediapipe not installed; photos will use an oval crop'); process.exit(0); }
const dest = join(process.cwd(), 'public', 'mediapipe');
if (!existsSync(dest)) mkdirSync(dest, { recursive: true });
cpSync(src, dest, { recursive: true, filter: (f) => !/README|package\.json|index\.d\.ts/.test(f) });
console.log('copied mediapipe ->', dest);
