const https = require("node:https");
const fs = require("node:fs");
const path = require("node:path");
const handler = require("../api/state");
const tmp = fs.mkdtempSync(path.join(require("node:os").tmpdir(), "diet-tls-"));
const key = path.join(tmp, "key.pem"),
  cert = path.join(tmp, "cert.pem");
require("node:child_process").execFileSync(
  "openssl",
  [
    "req",
    "-x509",
    "-newkey",
    "rsa:2048",
    "-nodes",
    "-days",
    "1",
    "-subj",
    "/CN=localhost",
    "-keyout",
    key,
    "-out",
    cert,
  ],
  { stdio: "ignore" },
);
const tls = { key: fs.readFileSync(key), cert: fs.readFileSync(cert) };
fs.rmSync(tmp, { recursive: true });
https
  .createServer(tls, async (req, res) => {
    const url = new URL(req.url, "http://localhost");
    if (url.pathname === "/api/state") {
      req.query = Object.fromEntries(url.searchParams);
      let body = "";
      for await (const chunk of req) body += chunk;
      req.body = body || undefined;
      res.status = (n) => {
        res.statusCode = n;
        return res;
      };
      res.json = (data) => {
        res.setHeader("Content-Type", "application/json");
        res.end(JSON.stringify(data));
      };
      return handler(req, res);
    }
    const file = url.pathname === "/" ? "index.html" : url.pathname.slice(1);
    if (
      ![
        "index.html",
        "app.js",
        "icon.svg",
        "manifest.webmanifest",
        "apple-touch-icon.png",
      ].includes(file)
    ) {
      res.writeHead(404);
      return res.end();
    }
    res.setHeader(
      "Content-Type",
      file.endsWith(".js")
        ? "application/javascript"
        : file.endsWith(".html")
          ? "text/html"
          : "application/octet-stream",
    );
    fs.createReadStream(path.join(__dirname, "../public", file)).pipe(res);
  })
  .listen(4173, "127.0.0.1");
