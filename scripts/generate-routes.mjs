import { spawnSync } from "node:child_process";

const command = process.platform === "win32" ? "tsr.cmd" : "tsr";
const result = spawnSync(command, ["generate"], {
  env: { ...process.env, NODE_ENV: "production" },
  shell: process.platform === "win32",
  stdio: "inherit",
});

if (result.error) {
  console.error(result.error);
  process.exit(1);
}

process.exit(result.status ?? 1);
