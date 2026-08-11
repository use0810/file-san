const { app, BrowserWindow, shell } = require("electron");
const path = require("path");
const fs = require("fs");
const http = require("http");
const { spawn } = require("child_process");

const PORT = Number(process.env.DOCRAG_PORT || 3847);
const HOST = "127.0.0.1";

/** @type {import('child_process').ChildProcess | null} */
let devChild = null;

function packaged() {
  return app.isPackaged;
}

function userRoot() {
  return path.join(app.getPath("documents"), "ファイルさん");
}

function loadUserEnv(filePath) {
  if (!fs.existsSync(filePath)) return;
  const text = fs.readFileSync(filePath, "utf8");
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim();
    if (!line || line.startsWith("#")) continue;
    const i = line.indexOf("=");
    if (i < 1) continue;
    const key = line.slice(0, i).trim();
    let value = line.slice(i + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    if (!process.env[key]) process.env[key] = value;
  }
}

function ensureUserDirs() {
  const root = userRoot();
  const vault = path.join(root, "storage");
  const data = path.join(root, "data");
  const envFile = path.join(root, ".env.local");
  fs.mkdirSync(vault, { recursive: true });
  fs.mkdirSync(data, { recursive: true });

  const seedVault = packaged()
    ? path.join(process.resourcesPath, "vault-seed")
    : path.join(process.cwd(), "vault");
  const seeded = path.join(root, ".seeded");
  if (!fs.existsSync(seeded) && fs.existsSync(seedVault)) {
    copyDir(seedVault, vault);
    fs.writeFileSync(seeded, new Date().toISOString(), "utf8");
  }

  const envExample = packaged()
    ? path.join(process.resourcesPath, "env.example")
    : path.join(process.cwd(), ".env.example");
  if (!fs.existsSync(envFile) && fs.existsSync(envExample)) {
    fs.copyFileSync(envExample, envFile);
  }

  loadUserEnv(envFile);
  process.env.DOCRAG_VAULT_DIR = vault;
  process.env.DOCRAG_DATA_DIR = data;
  return { root, vault, data, envFile };
}

function copyDir(src, dest) {
  fs.mkdirSync(dest, { recursive: true });
  for (const entry of fs.readdirSync(src, { withFileTypes: true })) {
    if (entry.name.startsWith(".")) continue;
    const from = path.join(src, entry.name);
    const to = path.join(dest, entry.name);
    if (entry.isDirectory()) copyDir(from, to);
    else if (!fs.existsSync(to)) fs.copyFileSync(from, to);
  }
}

function waitForServer(timeoutMs = 40000) {
  const url = `http://${HOST}:${PORT}`;
  const started = Date.now();
  return new Promise((resolve, reject) => {
    const tick = () => {
      const req = http.get(url, (res) => {
        res.resume();
        resolve();
      });
      req.on("error", () => {
        if (Date.now() - started > timeoutMs) {
          reject(new Error("サーバーの起動がタイムアウトしました"));
        } else {
          setTimeout(tick, 250);
        }
      });
    };
    tick();
  });
}

async function startServer() {
  process.env.PORT = String(PORT);
  process.env.HOSTNAME = HOST;
  process.env.NEXTAUTH_URL = `http://${HOST}:${PORT}`;

  if (!packaged()) {
    const nextBin = path.join(
      process.cwd(),
      "node_modules",
      "next",
      "dist",
      "bin",
      "next",
    );
    devChild = spawn(process.execPath, [nextBin, "dev", "-p", String(PORT), "-H", HOST], {
      cwd: process.cwd(),
      env: process.env,
      stdio: "inherit",
    });
    return;
  }

  const standalone = path.join(process.resourcesPath, "standalone");
  process.chdir(standalone);
  require(path.join(standalone, "server.js"));
}

function createWindow() {
  const win = new BrowserWindow({
    width: 1320,
    height: 860,
    minWidth: 900,
    minHeight: 600,
    title: "ファイルさん",
    autoHideMenuBar: true,
    webPreferences: {
      sandbox: true,
    },
  });

  win.webContents.setWindowOpenHandler(({ url }) => {
    shell.openExternal(url);
    return { action: "deny" };
  });

  void win.loadURL(`http://${HOST}:${PORT}`);
}

app.whenReady().then(async () => {
  ensureUserDirs();
  await startServer();
  await waitForServer();
  createWindow();

  app.on("activate", () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") app.quit();
});

app.on("before-quit", () => {
  if (devChild && !devChild.killed) devChild.kill();
});
