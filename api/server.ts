import { createServer } from "node:http";
import { Readable } from "node:stream";
import { createApi } from "./index.ts";
import { persistentApi } from "./persistent.ts";
import { directory, embedded, supabase, type Storage } from "./storage.ts";
import { testAccounts, type Credentials } from "./identity.ts";
import { readFileSync, existsSync } from "node:fs";
import { readFile } from "node:fs/promises";

const pages = new Map([
  ["/join/", ["./join.html", "text/html; charset=utf-8"]],
  [
    "/join/access.js",
    ["../src/locales/access.js", "text/javascript; charset=utf-8"],
  ],
  ["/join/accounts.js", ["./accounts.js", "text/javascript; charset=utf-8"]],
  ["/join/app.js", ["./join.js", "text/javascript; charset=utf-8"]],
  ["/join/style.css", ["./join.css", "text/css"]],
  ["/join/sun.svg", ["../public/sun.svg", "image/svg+xml"]],
  ["/join/courtyard.svg", ["../public/courtyard.svg", "image/svg+xml"]],
  [
    "/join/fraunces.woff2",
    [
      "../node_modules/@fontsource-variable/fraunces/files/fraunces-latin-wght-normal.woff2",
      "font/woff2",
    ],
  ],
  [
    "/join/dm.woff2",
    [
      "../node_modules/@fontsource-variable/dm-sans/files/dm-sans-latin-wght-normal.woff2",
      "font/woff2",
    ],
  ],
  ["/join/terrace.webp", ["../public/terrace.webp", "image/webp"]],
]);
const types: Record<string, string> = {
  html: "text/html; charset=utf-8",
  js: "text/javascript",
  css: "text/css",
  webmanifest: "application/manifest+json",
  webp: "image/webp",
  svg: "image/svg+xml",
  png: "image/png",
  woff2: "font/woff2",
};
async function dashboard(url: string, res: import("node:http").ServerResponse) {
  const file = url.slice("/app/".length) || "index.html";
  const ext = file.split(".").pop()!;
  if (
    !/^(?:assets\/)?[a-zA-Z0-9._-]+$/.test(file) ||
    !Object.hasOwn(types, ext)
  ) {
    res.writeHead(404).end();
    return;
  }
  try {
    const content = await readFile(new URL("../dist/" + file, import.meta.url));
    res
      .writeHead(200, {
        "Content-Type": types[ext],
        "Cache-Control": "no-cache",
        "Referrer-Policy": "no-referrer",
        "Content-Security-Policy":
          "default-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'; object-src 'none'; img-src 'self' blob:; media-src 'self' blob:",
      })
      .end(content);
  } catch {
    res.writeHead(404).end("Run npm run build before opening the dashboard.");
  }
}
export function localServer(accounts: Credentials) {
  return httpServer(createApi(accounts));
}
export function databaseServer(storage: Storage) {
  return httpServer(persistentApi(storage));
}
function httpServer(handle: ReturnType<typeof createApi>) {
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
      if (req.method === "GET" && req.url?.startsWith("/app/"))
        return await dashboard(req.url, res);
      if (req.method === "GET" && req.url === "/") {
        res.writeHead(302, { Location: "/join/" }).end();
        return;
      }
      const page = pages.get(req.url?.split("?")[0] ?? "");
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
          origin: req.headers.origin ?? "",
          cookie: req.headers.cookie ?? "",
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
      res.writeHead(response.status, {
        ...Object.fromEntries(response.headers),
        "set-cookie": response.headers.getSetCookie(),
        "cache-control": "no-store",
      });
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
  const { SUPABASE_URL: url, SUPABASE_PUBLISHABLE_KEY: key } = process.env;
  const storage =
    url !== undefined || key !== undefined
      ? supabase(url ?? "", key ?? "")
      : (await embedded(accounts, directory())).storage;
  const server = databaseServer(storage).listen(port, "127.0.0.1", () => {
    if (!existsSync(new URL("../dist/index.html", import.meta.url)))
      console.log("Run npm run build for the dashboard.");
    console.log("Aangan · http://127.0.0.1:" + port + "/join/");
    if (storage.mode === "supabase") return;
    console.log(
      "Local PostgreSQL in",
      directory(),
      "\nTemporary test codes for this run only. Keep these local.",
    );
    for (const [name, code] of accounts) console.log(name, code);
  });
  const shutdown = () => server.close(() => void storage.close());
  process.once("SIGINT", shutdown);
  process.once("SIGTERM", shutdown);
  server.on("error", async (err) => {
    await storage.close();
    throw err;
  });
}
