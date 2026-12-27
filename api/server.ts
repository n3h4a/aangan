import { createServer } from "node:http";
import { Readable } from "node:stream";
import { createApi } from "./index.ts";

// Only this local adapter trusts a demo header. Do not expose it to a network.
export function localServer() {
  const handle = createApi((request) => request.headers.get("x-demo-user"));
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
      const init: RequestInit & { duplex?: "half" } = {
        method: req.method,
        headers: {
          "x-demo-user": String(req.headers["x-demo-user"] ?? ""),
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
  localServer().listen(port, "127.0.0.1", () =>
    console.log(
      "Aangan demo API · http://127.0.0.1:" + port + "/api/v1/health",
    ),
  );
}
