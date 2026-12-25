import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const backendDir = fileURLToPath(new URL("../", import.meta.url));
const windows = process.platform === "win32";
const venvPython = join(backendDir, ".venv", windows ? "Scripts/python.exe" : "bin/python");
const pythonVersionCheck = "import sys; sys.exit(sys.version_info < (3, 12))";
const [command, ...args] = process.argv.slice(2);

function run(program, arguments_) {
  const result = spawnSync(program, arguments_, {
    cwd: backendDir,
    stdio: "inherit",
  });
  if (result.error) {
    console.error(result.error.message);
  }
  if (result.status !== 0) {
    process.exit(result.status ?? 1);
  }
}

function isSupportedPython(program, flags = []) {
  return spawnSync(program, [...flags, "-c", pythonVersionCheck], {
    cwd: backendDir,
    stdio: "ignore",
  }).status === 0;
}

if (command === "install") {
  if (!existsSync(venvPython)) {
    const candidates = windows
      ? [["py", ["-3"]], ["python", []]]
      : [["python3.12", []], ["python3", []], ["python", []]];
    const python = candidates.find(([program, flags]) => isSupportedPython(program, flags));
    if (!python) {
      console.error("Install Python 3.12 or later and make it available on PATH, then rerun npm install.");
      process.exit(1);
    }
    const [program, flags] = python;
    run(program, [...flags, "-m", "venv", ".venv"]);
  } else if (!isSupportedPython(venvPython)) {
    console.error("Move the existing backend/.venv aside, then rerun npm install with Python 3.12 or later.");
    process.exit(1);
  }

  run(venvPython, ["-m", "pip", "install", "-r", "requirements.txt"]);
} else {
  const commands = {
    dev: ["-m", "uvicorn", "app.main:app", "--reload"],
    start: ["-m", "uvicorn", "app.main:app"],
    "create-user": ["scripts/create_user.py"],
  };
  if (!existsSync(venvPython)) {
    console.error("Run npm install in backend/ first.");
    process.exit(1);
  }
  run(venvPython, [...commands[command], ...args]);
}
