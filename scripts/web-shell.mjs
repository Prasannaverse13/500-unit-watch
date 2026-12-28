// Adds two things to the web app's page (public/app/index.html):
// 1. iPhone "Add to Home Screen" support, so Kaval opens full screen like an app.
// 2. On a wide desktop window, the app opens inside a phone frame at /try
//    (add ?full=1 to skip it). Run by build-web.mjs; safe to run twice.
import { readFileSync, writeFileSync } from "node:fs";

const file = "public/app/index.html";
const MARK = "<!-- kaval-shell -->";
const tags = `${MARK}
    <meta name="apple-mobile-web-app-capable" content="yes" />
    <meta name="mobile-web-app-capable" content="yes" />
    <meta name="apple-mobile-web-app-status-bar-style" content="black" />
    <meta name="apple-mobile-web-app-title" content="Kaval" />
    <meta name="theme-color" content="#000000" />
    <link rel="apple-touch-icon" href="/try/apple-touch-icon.png" />
    <link rel="manifest" href="/try/manifest.webmanifest" />
    <style>html,body{background:#000}*{scrollbar-width:none}*::-webkit-scrollbar{display:none}</style>
    <script>
      (function () {
        var full = /[?&]full=1/.test(location.search) || navigator.standalone || matchMedia("(display-mode: standalone)").matches;
        if (!full && window.top === window && matchMedia("(min-width: 900px)").matches)
          location.replace("/try?p=" + encodeURIComponent(location.pathname + location.search));
      })();
    </script>
`;

let html = readFileSync(file, "utf8");
if (!html.includes(MARK)) {
  html = html.replace("<title>Kaval</title>", `<title>Kaval</title>\n    ${tags}`);
  if (!html.includes(MARK)) throw new Error("could not find <title> in " + file);
  writeFileSync(file, html);
}
console.log("web shell added to " + file);
