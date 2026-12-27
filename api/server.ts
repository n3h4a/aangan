import { createServer } from "node:http";
import { Readable } from "node:stream";
import { createApi } from "./index.ts";
import { testAccounts, type Credentials } from "./identity.ts";
import { readFileSync } from "node:fs";

const pages = new Map([
  ["/join/", ["./join.html", "text/html; charset=utf-8"]],
  ["/join/app.js", ["./join.js", "text/javascript; charset=utf-8"]],
  ["/join/style.css", ["./join.css", "text/css"]],
  ["/join/sun.svg", ["../public/sun.svg", "image/svg+xml"]],
  ["/join/terrace.webp", ["../public/terrace.webp", "image/webp"]],
]);
export function localServer(accounts: Credentials) {
  const handle = createApi(accounts);
  return createServer(async (req, res) => {
    const address = req.socket.localPort;
    const host = "127.0.0.1:" + address;
    if (
      req.headers.host !== host ||
      (req.headers.origin && req.headers.origin !== "http://" + host)
    ) {
      res.writeHead(403).end();
      return;
    }
    try {
      const page = pages.get(req.url ?? "");
      if (page && req.method === "GET") {
        const content = readFileSync(new URL(page[0], import.meta.url));
        res.writeHead(200, {
          "Content-Type": page[1],
          "Cache-Control": "no-store",
          "Referrer-Policy": "no-referrer",
          "Content-Security-Policy":
            "default-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'; object-src 'none'",
        });
        res.end(content);
        return;
      }
      const init: RequestInit & { duplex?: "half" } = {
        method: req.method,
        headers: {
          ...(req.headers["x-demo-user"] !== undefined
            ? { "x-demo-user": "unsupported" }
            : {}),
          authorization: req.headers.authorization ?? "",
          ...Object.fromEntries(
            ["if-match", "idempotency-key"].flatMap((name) => {
              const value = req.headers[name];
              return value === undefined ? [] : [[name, String(value)]];
            }),
          ),
          "content-type": req.headers["content-type"] ?? "",
        },
      };
      if (req.method === "POST") {
        init.body = Readable.toWeb(req) as ReadableStream<Uint8Array>;
        init.duplex = "half";
      }
      const response = await handle(
        new Request("http://" + host + req.url, init),
      );
      res.writeHead(response.status, Object.fromEntries(response.headers));
      res.end(await response.text());
    } catch {
      res
        .writeHead(400, {
          "Content-Type": "application/json",
          "Cache-Control": "no-store",
        })
        .end('{"error":"bad_request"}');
    }
  });
}
if (import.meta.main) {
  const port = Number(process.env.PORT || 4191);
  const accounts = testAccounts();
  localServer(accounts).listen(port, "127.0.0.1", () => {
    console.log(
      "Aangan · http://127.0.0.1:" +
        port +
        "/join/\nTemporary test codes for this run only. Keep these local.",
    );
    for (const [name, code] of accounts) console.log(name, code);
  });
}
