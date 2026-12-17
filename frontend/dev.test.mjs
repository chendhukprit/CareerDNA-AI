import { createServer } from "vite";
import assert from "node:assert/strict";
const server = await createServer({ server: { port: 0, open: false } });
try {
  await server.listen();
  const base = server.resolvedUrls.local[0];
  assert.equal((await fetch(base)).status, 200);
  for (const path of [
    "backend/.env",
    "backend/.env?raw",
    "backend/app.py",
    "backend/skills.py?raw",
    "backend/001.sql",
    "backend/accounts.py?raw",
    "backend/001.sql?import",
  ]) {
    const r = await fetch(base + path);
    assert.ok([403, 404].includes(r.status), path + " returned " + r.status);
  }
  console.log("Vite private paths blocked");
} finally {
  await server.close();
}
