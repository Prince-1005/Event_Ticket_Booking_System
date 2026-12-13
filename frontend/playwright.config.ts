import { defineConfig } from "@playwright/test";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const currentDir = path.dirname(fileURLToPath(import.meta.url));

const PYTHON_EXE =
  process.env.E2E_PYTHON_EXE ??
  "C:\\Users\\Mr. PRINCE\\AppData\\Local\\Python\\pythoncore-3.14-64\\python.exe";

const SQLA_PURE_PATH =
  "C:\\Users\\Mr. PRINCE\\.gemini\\antigravity\\brain\\de2f2cea-816b-4f99-ad15-a8386db84bef\\scratch\\sqla_pure";

const CACHED_CHROME =
  "C:\\Users\\Mr. PRINCE\\AppData\\Local\\ms-playwright\\chromium-1248\\chrome-win64\\chrome.exe";

const e2eDbPath = path.resolve(currentDir, "e2e/e2e_event_booking.db").replace(/\\/g, "/");
const backendDir = path.resolve(currentDir, "../backend");

export default defineConfig({
  testDir: "./e2e",
  timeout: 45_000,
  expect: {
    timeout: 10_000,
  },
  fullyParallel: false,
  workers: 1,
  retries: 0,
  reporter: [["list"]],
  use: {
    baseURL: "http://127.0.0.1:15173",
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
    launchOptions: {
      executablePath: fs.existsSync(CACHED_CHROME) ? CACHED_CHROME : undefined,
      args: ["--no-proxy-server"],
    },
  },
  webServer: process.env.PW_E2E_EXTERNAL_SERVERS
    ? undefined
    : [
    {
      command: `"${PYTHON_EXE}" -m uvicorn app.main:app --host 127.0.0.1 --port 18000 --timeout-graceful-shutdown 1`,
      cwd: backendDir,
      port: 18000,
      reuseExistingServer: false,
      timeout: 30_000,
      env: {
        ...process.env,
        PYTHONPATH: fs.existsSync(SQLA_PURE_PATH)
          ? `${SQLA_PURE_PATH}${path.delimiter}${process.env.PYTHONPATH ?? ""}`
          : (process.env.PYTHONPATH ?? ""),
        DATABASE_URL: `sqlite:///${e2eDbPath}`,
        CORS_ORIGINS: "http://localhost:15173,http://127.0.0.1:15173",
      },
    },
    {
      command: `"${process.execPath}" "${path.resolve(currentDir, "node_modules/vite/bin/vite.js")}" --host 127.0.0.1 --port 15173`,
      cwd: currentDir,
      port: 15173,
      reuseExistingServer: false,
      timeout: 30_000,
      env: {
        ...process.env,
        VITE_API_PROXY_TARGET: "http://127.0.0.1:18000",
      },
    },
  ],
});
