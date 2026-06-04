import { spawn } from "node:child_process";
import { existsSync } from "node:fs";
import { platform } from "node:os";
import { setTimeout as wait } from "node:timers/promises";

const port = Number(process.env.PORT || 5287);
const url = `http://localhost:${port}/`;

function commandName(name) {
  return platform() === "win32" ? `${name}.cmd` : name;
}

function run(command, args) {
  return new Promise((resolve, reject) => {
    const child = spawn(command, args, {
      cwd: process.cwd(),
      shell: platform() === "win32",
      stdio: "inherit"
    });

    child.on("exit", (code) => {
      if (code === 0) {
        resolve();
      } else {
        reject(new Error(`${command} ${args.join(" ")} exited with ${code}`));
      }
    });
  });
}

function startDetached(command, args) {
  const child = spawn(command, args, {
    cwd: process.cwd(),
    detached: true,
    shell: platform() === "win32",
    stdio: "ignore"
  });
  child.unref();
}

async function isServing() {
  try {
    const response = await fetch(url, { signal: AbortSignal.timeout(2000) });
    return response.ok;
  } catch {
    return false;
  }
}

function openUrl(targetUrl) {
  if (platform() === "win32") {
    startDetached("cmd", ["/c", "start", "", targetUrl]);
    return;
  }

  if (platform() === "darwin") {
    startDetached("open", [targetUrl]);
    return;
  }

  startDetached("xdg-open", [targetUrl]);
}

if (!existsSync("dist/index.html")) {
  await run(commandName("npm"), ["run", "build"]);
}

if (!(await isServing())) {
  startDetached(commandName("npm"), [
    "run",
    "preview",
    "--",
    "--host",
    "0.0.0.0",
    "--port",
    String(port)
  ]);

  for (let attempt = 0; attempt < 10; attempt += 1) {
    await wait(500);
    if (await isServing()) {
      break;
    }
  }
}

openUrl(url);
