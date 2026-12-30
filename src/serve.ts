// npm start: the page that is published, built anew on each visit.
import { createServer } from "node:http";
import { page } from "../scripts/build-pages.ts";
const port = Number(process.env["PORT"] ?? 4173);
createServer((q, r) => { const ok = q.url === "/"; r.writeHead(ok ? 200 : 404, { "content-type": "text/html; charset=utf-8" }); r.end(ok ? page() : "Not found"); }).listen(port, "127.0.0.1");
