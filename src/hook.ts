import { appendFile } from "node:fs/promises";
import { classify, type Decision } from "./classifier.ts";

interface PreToolUsePayload {
  session_id?: string;
  hook_event_name?: string;
  tool_name?: string;
  tool_input?: unknown;
  cwd?: string;
}

async function readStdin(): Promise<string> {
  const chunks: Uint8Array[] = [];
  for await (const chunk of Bun.stdin.stream()) {
    chunks.push(chunk);
  }
  const total = chunks.reduce((n, c) => n + c.byteLength, 0);
  const buf = new Uint8Array(total);
  let offset = 0;
  for (const c of chunks) {
    buf.set(c, offset);
    offset += c.byteLength;
  }
  return new TextDecoder().decode(buf);
}

function emit(decision: Decision, reason: string): void {
  const out = {
    hookSpecificOutput: {
      hookEventName: "PreToolUse",
      permissionDecision: decision,
      permissionDecisionReason: reason,
    },
  };
  process.stdout.write(JSON.stringify(out));
}

function log(message: string): void {
  const path = process.env.AUTO_APPROVE_LOG;
  if (!path) return;
  const line = `[${new Date().toISOString()}] ${message}\n`;
  appendFile(path, line).catch(() => {});
}

export async function runHook(): Promise<void> {
  let raw: string;
  try {
    raw = await readStdin();
  } catch (err) {
    emit("ask", `failed to read stdin: ${String(err)}`);
    return;
  }

  let payload: PreToolUsePayload;
  try {
    payload = JSON.parse(raw) as PreToolUsePayload;
  } catch {
    emit("ask", "hook input was not valid JSON");
    return;
  }

  const toolName = payload.tool_name;
  if (typeof toolName !== "string" || toolName.length === 0) {
    emit("ask", "hook input missing tool_name");
    return;
  }

  try {
    const result = await classify({
      tool_name: toolName,
      tool_input: payload.tool_input ?? {},
      cwd: payload.cwd ?? process.cwd(),
    });
    log(`${toolName} -> ${result.decision}: ${result.reason}`);
    emit(result.decision, result.reason);
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    log(`${toolName} -> ask (error): ${message}`);
    emit("ask", `classifier failed: ${message}`);
  }
}
