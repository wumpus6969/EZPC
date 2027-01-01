// Starts @playwright/mcp with a fresh browser profile, so it never opens the owner's own sign-ins.
// A cloud container has its own Chromium, no display and no sandbox. Elsewhere the installed Chrome is used,
// or Edge on a Windows computer without Chrome.
import { spawn } from "node:child_process";
import { existsSync } from "node:fs";
import { join } from "node:path";

const cloudChromium = "/opt/pw-browsers/chromium";
const cloud = existsSync(cloudChromium) ? ["--headless", "--no-sandbox", "--executable-path", cloudChromium] : [];
const windows = process.platform === "win32"; // npx is npx.cmd there, which needs a shell
const chromeFolders = [process.env.PROGRAMFILES, process.env["PROGRAMFILES(X86)"], process.env.LOCALAPPDATA].filter(Boolean);
const hasChrome = chromeFolders.some((folder) => existsSync(join(folder, "Google", "Chrome", "Application", "chrome.exe")));
const edge = windows && !hasChrome && !process.env.PLAYWRIGHT_MCP_BROWSER ? ["--browser", "msedge"] : [];
const server = spawn("npx", ["-y", "@playwright/mcp@0.0.88", "--isolated", ...cloud, ...edge], { stdio: "inherit", shell: windows });
server.on("error", (error) => { console.error(error.message); process.exit(1); });
server.on("exit", (code) => process.exit(code ?? 1));
for (const signal of ["SIGINT", "SIGTERM"]) process.on(signal, () => server.kill(signal));
