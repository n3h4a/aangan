import { readFile, cp, mkdir, copyFile, writeFile } from "node:fs/promises";

const root = "pages-dist";
await mkdir(root + "/join", { recursive: true });
const revision = process.env.CF_PAGES_COMMIT_SHA || process.env.GITHUB_SHA;
if (revision && /^[0-9a-f]{40}$/.test(revision)) {
  await writeFile(root + "/join/revision.txt", revision + "\n");
}
await cp("dist", root + "/app", { recursive: true });
for (const [source, target] of [
  ["api/join.html", "index.html"],
  ["api/join.css", "style.css"],
  ["src/locales/access.js", "access.js"],
  ["api/accounts.js", "accounts.js"],
  ["api/join.js", "app.js"],
  ["art/play.js", "play.js"],
  ["public/window.svg", "window.svg"],
  ["public/sun.svg", "sun.svg"],
  ["public/courtyard.svg", "courtyard.svg"],
  ["node_modules/@fontsource-variable/fraunces/files/fraunces-latin-wght-normal.woff2", "fraunces.woff2"],
  ["node_modules/@fontsource-variable/dm-sans/files/dm-sans-latin-wght-normal.woff2", "dm.woff2"],
]) {
  await copyFile(source, root + "/join/" + target);
}
const joinPage = await readFile(root + "/join/index.html", "utf8");
await writeFile(root + "/join/index.html", joinPage.replace("<!-- courtyard -->", await readFile("art/scene.svg", "utf8")).replace("</head>", '<script src="play.js" defer></script></head>').replace(
  "<!-- demo-link -->",
  '<a id="demo" href="/demo/?start=family">Try the family demo</a><a href="/demo/?start=parent" id="parentDemo">Try as Ma</a><a id="chai" href="/demo/?start=family#chai" hidden>Plan the 6 pm call</a><span id="sample"></span>',
));
await writeFile(root + "/404.html", "<h1>Page not found</h1>");
await cp("dist", root + "/demo", { recursive: true });
const configured = process.env.PREVIEW_SUPABASE_URL &&
  process.env.PREVIEW_SUPABASE_PUBLISHABLE_KEY;
const landing = configured ? "/join/" : "/demo/";
// Fragments keep the installed web app and its relative assets in one scope.
const routes = [
  "/ " + landing + " 302",
  "/login /join/?access=login 302",
  "/signup /join/?access=signup 302",
  "/recover /join/?access=recover 302",
  "/invite/:id /join/#:id 302",
  ...["home", "plan", "memories", "family", "settings"].map(
    (name) => "/" + name + " /app/#/" + name + " 302",
  ),
];
await writeFile(root + "/_redirects", routes.join("\n") + "\n");
await writeFile(root + "/_routes.json", JSON.stringify({
  version: 1,
  include: ["/api/*"],
  exclude: [],
}));
await writeFile(root + "/_headers", `/*
  X-Robots-Tag: noindex, nofollow
  Referrer-Policy: no-referrer
  X-Content-Type-Options: nosniff
  X-Frame-Options: DENY
/join/*
  Cache-Control: no-store
  Content-Security-Policy: default-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'
/demo/*
  Permissions-Policy: camera=(), microphone=(self), geolocation=()
/demo/sw.js
  Cache-Control: no-cache
/app/*
  Content-Security-Policy: default-src 'self'; script-src 'self'; connect-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; media-src 'self' blob:; object-src 'none'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'
  Permissions-Policy: camera=(), microphone=(self), geolocation=()
  Cross-Origin-Resource-Policy: same-origin
/app/sw.js
  Cache-Control: no-cache
`);
