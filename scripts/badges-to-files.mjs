// Writes each approved category badge (shared/badge-data.js) out as its own PNG so the map can
// load only the types it shows. The bytes are the decoded original, so the art is unchanged.
import fs from 'node:fs';
import path from 'node:path';
import { BADGE_PNG } from '../shared/badge-data.js';
const out = path.join(new URL('..', import.meta.url).pathname, 'public', 'img', 'badge');
fs.mkdirSync(out, { recursive: true });
let total = 0;
for (const [name, b64] of Object.entries(BADGE_PNG)) {
  const buf = Buffer.from(b64, 'base64');
  fs.writeFileSync(path.join(out, `${name}.png`), buf);
  total += buf.length;
  console.log(name, buf.length);
}
console.log('badges', Object.keys(BADGE_PNG).length, 'bytes', total);
