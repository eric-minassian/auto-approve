#!/usr/bin/env bun
import { runHook } from "./hook.ts";
import { install, uninstall } from "./install.ts";

const USAGE = `auto-approve — Claude Code auto mode for Bedrock users

Usage:
  auto-approve hook         Run as a PreToolUse hook (reads JSON from stdin)
  auto-approve install      Register the hook in ~/.claude/settings.json
  auto-approve uninstall    Remove the hook from ~/.claude/settings.json
  auto-approve --help       Show this help

Env vars:
  AUTO_APPROVE_MODEL        Bedrock model id (default: us.anthropic.claude-haiku-4-5-20251001-v1:0)
  AUTO_APPROVE_AWS_REGION   AWS region (falls back to AWS_REGION / AWS_DEFAULT_REGION)
  AUTO_APPROVE_TIMEOUT_MS   Classifier timeout in ms (default: 8000)
  AUTO_APPROVE_LOG          If set, append decisions to this log file
`;

async function main(): Promise<number> {
  const cmd = process.argv[2];

  if (!cmd || cmd === "--help" || cmd === "-h" || cmd === "help") {
    process.stdout.write(USAGE);
    return 0;
  }

  switch (cmd) {
    case "hook":
      await runHook();
      return 0;
    case "install":
      await install();
      return 0;
    case "uninstall":
      await uninstall();
      return 0;
    default:
      process.stderr.write(`Unknown command: ${cmd}\n\n${USAGE}`);
      return 1;
  }
}

main().then(
  (code) => process.exit(code),
  (err) => {
    process.stderr.write(`auto-approve: ${err instanceof Error ? err.message : String(err)}\n`);
    process.exit(1);
  },
);
