import { readFile, writeFile, mkdir } from "node:fs/promises";
import { homedir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const HOOK_TAG = "auto-approve-bedrock";

interface HookCommand {
  type: "command";
  command: string;
}

interface HookMatcher {
  matcher?: string;
  hooks: HookCommand[];
}

interface ClaudeSettings {
  hooks?: {
    PreToolUse?: HookMatcher[];
    [event: string]: HookMatcher[] | undefined;
  };
  [key: string]: unknown;
}

function settingsPath(): string {
  return join(homedir(), ".claude", "settings.json");
}

function hookCommand(): string {
  const here = dirname(fileURLToPath(import.meta.url));
  const entry = resolve(here, "cli.ts");
  return `bun run ${JSON.stringify(entry)} hook # ${HOOK_TAG}`;
}

async function readSettings(): Promise<ClaudeSettings> {
  try {
    const raw = await readFile(settingsPath(), "utf8");
    return JSON.parse(raw) as ClaudeSettings;
  } catch (err) {
    if (
      err &&
      typeof err === "object" &&
      "code" in err &&
      (err as { code: string }).code === "ENOENT"
    ) {
      return {};
    }
    throw err;
  }
}

async function writeSettings(settings: ClaudeSettings): Promise<void> {
  await mkdir(dirname(settingsPath()), { recursive: true });
  await writeFile(
    settingsPath(),
    JSON.stringify(settings, null, 2) + "\n",
    "utf8",
  );
}

function isOurHook(cmd: HookCommand): boolean {
  return cmd.type === "command" && cmd.command.includes(HOOK_TAG);
}

export async function install(): Promise<void> {
  const settings = await readSettings();
  settings.hooks ??= {};
  settings.hooks.PreToolUse ??= [];

  for (const matcher of settings.hooks.PreToolUse) {
    matcher.hooks = matcher.hooks.filter((h) => !isOurHook(h));
  }
  settings.hooks.PreToolUse = settings.hooks.PreToolUse.filter(
    (m) => m.hooks.length > 0,
  );

  settings.hooks.PreToolUse.push({
    matcher: ".*",
    hooks: [{ type: "command", command: hookCommand() }],
  });

  await writeSettings(settings);
  console.log(`Installed auto-approve hook into ${settingsPath()}`);
  console.log(
    "Restart Claude Code (or start a new session) for the hook to take effect.",
  );
}

export async function uninstall(): Promise<void> {
  const settings = await readSettings();
  const matchers = settings.hooks?.PreToolUse;
  if (!matchers) {
    console.log("No PreToolUse hooks configured. Nothing to remove.");
    return;
  }
  let removed = 0;
  for (const matcher of matchers) {
    const before = matcher.hooks.length;
    matcher.hooks = matcher.hooks.filter((h) => !isOurHook(h));
    removed += before - matcher.hooks.length;
  }
  settings.hooks!.PreToolUse = matchers.filter((m) => m.hooks.length > 0);
  await writeSettings(settings);
  console.log(`Removed ${removed} auto-approve hook entr${removed === 1 ? "y" : "ies"}.`);
}
