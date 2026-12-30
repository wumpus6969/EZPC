// Local preview: npm start. The public site, plus the dashboard at /admin/ (this computer only).
import { createServer } from "node:http";
import { adminPage } from "../server/admin.mjs";
import { SECURITY_HEADERS, serveFile } from "../server/static.mjs";

const port = Number(process.env.PORT ?? 4173);
createServer(async (request, response) => {
  if (!/^\/admin\/?(\?|$)/.test(request.url)) return serveFile(request, response);
  response.writeHead(200, { ...SECURITY_HEADERS, "content-type": "text/html; charset=utf-8", "cache-control": "no-store" });
  response.end(await adminPage());
}).listen(port, "127.0.0.1", () => console.log(`http://127.0.0.1:${port}  dashboard: /admin/`));
