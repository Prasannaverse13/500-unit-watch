// Build the Kaval phone app for the web and put it in public/app, so anyone
// can try it at https://kaval-lake.vercel.app/app (no App Store, no Expo Go).
import { execSync } from "node:child_process";
import { cpSync, rmSync } from "node:fs";

execSync("npx expo export --platform web --output-dir dist-web", {
  cwd: "mobile",
  stdio: "inherit",
  env: { ...process.env, KAVAL_WEB_BASE: "/app", MSYS_NO_PATHCONV: "1" },
});
rmSync("public/app", { recursive: true, force: true });
cpSync("mobile/dist-web", "public/app", { recursive: true });
console.log("web app copied to public/app");
await import("./web-shell.mjs");
