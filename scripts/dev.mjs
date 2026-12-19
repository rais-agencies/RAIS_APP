import { spawn } from "node:child_process";

const isWindows = process.platform === "win32";
const npmCmd = isWindows ? "npm.cmd" : "npm";

function startProcess(name, args) {
  const child = spawn(npmCmd, args, {
    stdio: "inherit",
    shell: isWindows,
  });

  child.on("exit", (code) => {
    if (code !== null && code !== 0) {
      console.error(`[${name}] exited with code ${code}`);
    }
  });

  return child;
}

const api = startProcess("api", ["--workspace", "@rais/api", "run", "dev"]);
const web = startProcess("web", ["--workspace", "@rais/web", "run", "dev"]);

function shutdown() {
  api.kill("SIGINT");
  web.kill("SIGINT");
  process.exit(0);
}

process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
