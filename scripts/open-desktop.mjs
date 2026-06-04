import { existsSync } from "node:fs";
import { join } from "node:path";
import { platform } from "node:os";
import { spawn } from "node:child_process";

const executable = join(
  process.cwd(),
  "src-tauri",
  "target",
  "release",
  platform() === "win32" ? "lastframe.exe" : "lastframe"
);

if (!existsSync(executable)) {
  console.error("Desktop app is not built yet. Run `npm run desktop:build` first.");
  process.exit(1);
}

const child = spawn(executable, [], {
  cwd: process.cwd(),
  detached: true,
  stdio: "ignore"
});

child.unref();
