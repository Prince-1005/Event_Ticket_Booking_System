import { execSync, spawn } from "node:child_process";
import fs from "node:fs";
import net from "node:net";
import path from "node:path";
import { fileURLToPath } from "node:url";

const e2eDir = path.dirname(fileURLToPath(import.meta.url));
const frontendDir = path.resolve(e2eDir, "..");
const backendDir = path.resolve(frontendDir, "..", "backend");

const PYTHON_EXE =
  process.env.E2E_PYTHON_EXE ??
  "C:\\Users\\Mr. PRINCE\\AppData\\Local\\Python\\pythoncore-3.14-64\\python.exe";
const SQLA_PURE_PATH =
  "C:\\Users\\Mr. PRINCE\\.gemini\\antigravity\\brain\\de2f2cea-816b-4f99-ad15-a8386db84bef\\scratch\\sqla_pure";
const dbPath = path.resolve(e2eDir, "e2e_event_booking.db").replace(/\\/g, "/");

const pythonEnv = {
  ...process.env,
  PYTHONPATH: fs.existsSync(SQLA_PURE_PATH)
    ? `${SQLA_PURE_PATH}${path.delimiter}${process.env.PYTHONPATH ?? ""}`
    : (process.env.PYTHONPATH ?? ""),
  DATABASE_URL: `sqlite:///${dbPath}`,
  CORS_ORIGINS: "http://localhost:15173,http://127.0.0.1:15173",
};

function waitForPort(port, timeoutMs = 25_000) {
  const start = Date.now();
  return new Promise((resolve, reject) => {
    const attempt = () => {
      const sock = net.createConnection({ host: "127.0.0.1", port }, () => {
        sock.destroy();
        resolve();
      });
      sock.on("error", () => {
        sock.destroy();
        if (Date.now() - start > timeoutMs) {
          reject(new Error(`Timed out waiting for port ${port}`));
        } else {
          setTimeout(attempt, 250);
        }
      });
    };
    attempt();
  });
}

function killTree(pid) {
  if (!pid) return;
  try {
    if (process.platform === "win32") {
      execSync(`taskkill /PID ${pid} /T /F`, { stdio: "ignore" });
    } else {
      process.kill(pid, "SIGKILL");
    }
  } catch {
    // Process already exited
  }
}

// 1. Seed fresh isolated E2E SQLite database
execSync(`"${PYTHON_EXE}" "${path.resolve(e2eDir, "seed_e2e_db.py")}"`, {
  env: pythonEnv,
  stdio: "inherit",
});

// 2. Start isolated FastAPI & Vite servers
const uvicornProc = spawn(
  PYTHON_EXE,
  ["-m", "uvicorn", "app.main:app", "--host", "127.0.0.1", "--port", "18000"],
  { cwd: backendDir, env: pythonEnv, stdio: "inherit" },
);

const viteProc = spawn(
  process.execPath,
  [path.resolve(frontendDir, "node_modules/vite/bin/vite.js"), "--host", "127.0.0.1", "--port", "15173"],
  {
    cwd: frontendDir,
    env: { ...process.env, VITE_API_PROXY_TARGET: "http://127.0.0.1:18000" },
    stdio: "inherit",
  },
);

let exitCode = 1;
try {
  await Promise.all([waitForPort(18000), waitForPort(15173)]);

  const pwExit = await new Promise((resolve) => {
    const pw = spawn(
      process.execPath,
      [path.resolve(frontendDir, "node_modules/@playwright/test/cli.js"), "test", ...process.argv.slice(2)],
      {
        cwd: frontendDir,
        env: { ...process.env, PW_E2E_EXTERNAL_SERVERS: "1" },
        stdio: "inherit",
      },
    );
    pw.on("exit", (code) => resolve(code ?? 1));
  });
  exitCode = pwExit;
} finally {
  killTree(viteProc.pid);
  killTree(uvicornProc.pid);
}

process.exit(exitCode);
