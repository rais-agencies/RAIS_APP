import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, "..");
const webDir = path.join(rootDir, "apps", "web");
const androidDir = path.join(webDir, "android");
const isWindows = process.platform === "win32";

function getJavaMajorVersion(javaHome) {
  const javaBin = path.join(javaHome, "bin", isWindows ? "java.exe" : "java");
  if (!fs.existsSync(javaBin)) return 0;
  try {
    const res = spawnSync(javaBin, ["-version"], { encoding: "utf8" });
    const output = `${res.stdout ?? ""}\n${res.stderr ?? ""}`;
    const match = output.match(/version\s+"(\d+)(?:\.(\d+))?/);
    if (!match) return 0;
    const first = Number(match[1]);
    return first === 1 ? Number(match[2] ?? 0) : first;
  } catch {
    return 0;
  }
}

function listCandidateHomes() {
  const candidates = [];
  if (process.env.JAVA_HOME) candidates.push(process.env.JAVA_HOME);

  const searchDirs = [
    path.join(os.homedir(), ".jdks"),
    ...(isWindows
      ? [
          "C:\\Program Files\\Eclipse Adoptium",
          "C:\\Program Files\\Microsoft",
          "C:\\Program Files\\Java",
          "C:\\Program Files\\Android\\Android Studio\\jbr",
        ]
      : [
          "/Library/Java/JavaVirtualMachines",
          "/usr/lib/jvm",
        ]),
  ];

  for (const dir of searchDirs) {
    if (!fs.existsSync(dir)) continue;
    if (fs.existsSync(path.join(dir, "bin", isWindows ? "java.exe" : "java"))) {
      candidates.push(dir);
      continue;
    }
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      if (!entry.isDirectory()) continue;
      const full = path.join(dir, entry.name);
      const macHome = path.join(full, "Contents", "Home");
      candidates.push(fs.existsSync(macHome) ? macHome : full);
    }
  }

  return [...new Set(candidates)];
}

function findJdk21Home() {
  for (const home of listCandidateHomes()) {
    if (getJavaMajorVersion(home) >= 21) {
      return home;
    }
  }
  return null;
}

function runOrExit(command, args, cwd, env) {
  const useCmd = isWindows && (command.endsWith(".cmd") || command.endsWith(".bat"));
  const res = useCmd
    ? spawnSync(process.env.ComSpec || "cmd.exe", ["/d", "/c", command, ...args], {
        cwd,
        env,
        stdio: "inherit",
      })
    : spawnSync(command, args, {
        cwd,
        env,
        stdio: "inherit",
      });
  if (res.status !== 0) {
    process.exit(res.status ?? 1);
  }
}

const jdk21Home = findJdk21Home();
if (!jdk21Home) {
  console.error(
    "ERROR: JDK 21+ is required by Capacitor Android 9.2.\nInstall Eclipse Temurin JDK 21 (e.g., into ~/.jdks) or set JAVA_HOME.",
  );
  process.exit(1);
}

const env = {
  ...process.env,
  JAVA_HOME: jdk21Home,
  PATH: `${path.join(jdk21Home, "bin")}${path.delimiter}${process.env.PATH ?? ""}`,
};

const skipSync = process.argv.includes("--skip-sync");
if (!skipSync) {
  const npmCmd = isWindows ? "npm.cmd" : "npm";
  const npxCmd = isWindows ? "npx.cmd" : "npx";
  console.log(`[android:apk] Using JDK 21 at ${jdk21Home}`);
  if (!env.VITE_API_BASE_URL) {
    console.log(
      "[android:apk] Note: VITE_API_BASE_URL is not set; native app will use saved/manual API endpoint.",
    );
  }
  runOrExit(npmCmd, ["run", "build"], webDir, env);
  runOrExit(npxCmd, ["cap", "sync", "android"], webDir, env);
} else {
  console.log(`[android:apk] Using JDK 21 at ${jdk21Home} (skipping web build & cap sync)`);
}

const gradlew = isWindows ? "gradlew.bat" : "./gradlew";
runOrExit(gradlew, ["assembleDebug", "--no-daemon"], androidDir, env);

const apkPath = path.join(androidDir, "app", "build", "outputs", "apk", "debug", "app-debug.apk");
if (!fs.existsSync(apkPath)) {
  console.error(`ERROR: APK not found at ${apkPath}`);
  process.exit(1);
}

const stat = fs.statSync(apkPath);
console.log(`\n[android:apk] APK ready: ${apkPath} (${(stat.size / (1024 * 1024)).toFixed(2)} MB)`);
