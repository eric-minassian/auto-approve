# auto-approve

Auto mode for Claude Code users on Amazon Bedrock.

Anthropic's [auto mode](https://www.anthropic.com/engineering/claude-code-auto-mode) (March 2026) lets Claude Code skip permission prompts while a background classifier checks each tool call for safety. It's only available when Claude Code talks to the Anthropic API directly — Bedrock, Vertex, and Foundry users can't use it.

This tool replicates that behavior as a `PreToolUse` hook: every tool call is sent to Claude Haiku 4.5 (on your Bedrock account) acting as a safety classifier, which returns `allow`, `ask`, or `deny`. The decision is fed back to Claude Code through the standard hook output protocol.

## What it blocks

Mirrors Anthropic's auto-mode policy:

- Mass-deletion of files / directories / database tables
- Credential / secret exfiltration
- Suspected malicious or attacker-supplied code execution
- Prompt-injection signals in tool inputs
- Irreversible destructive operations on shared state (force-push to main, dropping prod DBs)
- Outbound messages / posts without obvious user intent

Everything else — reads, edits, tests, builds, normal git, package installs, dev servers — is allowed. When the classifier is uncertain, errors out, or times out, the hook returns `ask` so Claude Code shows the normal permission prompt.

## Install

Requires [Bun](https://bun.sh).

```bash
bun install
bun run src/cli.ts install
```

This patches `~/.claude/settings.json` to register a `PreToolUse` hook matching all tools. Restart your Claude Code session for it to take effect.

To remove it:

```bash
bun run src/cli.ts uninstall
```

## Configuration

| Env var | Default | Notes |
| --- | --- | --- |
| `AUTO_APPROVE_MODEL` | `us.anthropic.claude-haiku-4-5-20251001-v1:0` | Any Bedrock inference profile id |
| `AUTO_APPROVE_AWS_REGION` | falls back to `AWS_REGION` / `AWS_DEFAULT_REGION` | Region of the Bedrock model |
| `AUTO_APPROVE_TIMEOUT_MS` | `8000` | Classifier request timeout; falls through to `ask` on timeout |
| `AUTO_APPROVE_LOG` | unset | If set to a file path, decisions are appended for debugging |

AWS credentials come from the default chain (env vars, `~/.aws/credentials`, instance role, etc.) — the same ones Claude Code already uses for Bedrock.

## Caveats

- Self-hosted classifier ≠ Anthropic's classifier. The prompt mirrors the published policy but the actual auto-mode classifier has been red-teamed and tuned in ways this one hasn't.
- Adds ~500ms latency to every tool call (the round-trip to Haiku).
- Costs ~$0.0001 per tool call at current Haiku pricing.
- Existing `permissions.deny` rules in `settings.json` still take precedence — Claude Code applies deny rules before consulting hooks.
