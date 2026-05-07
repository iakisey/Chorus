/* eslint-disable */
import { NextRequest, NextResponse } from "next/server";
import { getAuthContext } from "@/lib/auth";
import { spawn } from "node:child_process";

interface TerminalSession {
  process: any;
  history: string[];
  controllers: Set<ReadableStreamDefaultController>;
  initialized: boolean;
}

const sessions: Map<string, TerminalSession> = (globalThis as any).terminalSessions || new Map();
if (process.env.NODE_ENV !== "production") {
  (globalThis as any).terminalSessions = sessions;
}

function getOrCreateSession(userId: string, terminalId: string) {
  const sessionKey = `${userId}:${terminalId}`;
  
  if (sessions.has(sessionKey)) {
    const existing = sessions.get(sessionKey)!;
    if (existing.process.killed || existing.process.exitCode !== null) {
      sessions.delete(sessionKey);
    } else {
      return existing;
    }
  }

  const shell = "/bin/bash";
  const shellArgs = ["--noprofile", "--norc", "-i"];

  const ptyProcess = spawn(shell, shellArgs, {
    cwd: process.cwd(),
    env: { 
      ...process.env, 
      TERM: "xterm-256color",
      BASH_SILENCE_DEPRECATION_WARNING: "1",
      PS1: `\nchorus:${terminalId}$ `
    },
    stdio: ["pipe", "pipe", "pipe"],
  });

  ptyProcess.stdout.setMaxListeners(50);
  ptyProcess.stderr.setMaxListeners(50);
  ptyProcess.stdin.setMaxListeners(50);

  const session: TerminalSession = {
    process: ptyProcess,
    history: [],
    controllers: new Set(),
    initialized: false,
  };

  const broadcast = (data: string) => {
    const payload = data.replace(/\r\n/g, "\n").replace(/\n/g, "\r\n");
    session.history.push(payload);
    if (session.history.length > 100) session.history.shift();

    const encoder = new TextEncoder();
    const sseMessage = encoder.encode(`data: ${JSON.stringify(payload)}\n\n`);
    
    session.controllers.forEach(controller => {
      try { controller.enqueue(sseMessage); } catch (e) {
        session.controllers.delete(controller);
      }
    });
  };

  ptyProcess.stdout.on("data", (data: any) => broadcast(data.toString()));
  ptyProcess.stderr.on("data", (data: any) => broadcast(data.toString()));

  ptyProcess.on("exit", (code: any) => {
    broadcast(`\r\n\x1b[31m[Session Finished: ${code}]\x1b[0m\r\n`);
    sessions.delete(sessionKey);
  });

  setTimeout(() => {
    if (ptyProcess.stdin && ptyProcess.stdin.writable) {
      ptyProcess.stdin.write("alias ls='ls -F'; clear\n");
    }
  }, 200);

  session.initialized = true;
  sessions.set(sessionKey, session);
  return session;
}

export async function GET(request: NextRequest) {
  const auth = await getAuthContext(request);
  if (!auth) return new Response("Unauthorized", { status: 401 });

  const userId = auth.actorUuid;
  const terminalId = request.nextUrl.searchParams.get("terminalId") || "default";
  const session = getOrCreateSession(userId, terminalId);

  const stream = new ReadableStream({
    start(controller) {
      session.controllers.add(controller);
      const encoder = new TextEncoder();
      const send = (msg: string) => {
        try { controller.enqueue(encoder.encode(`data: ${JSON.stringify(msg)}\n\n`)); } catch {}
      };

      send(`\r\n\x1b[32m[Stable Multi-Session Terminal: ${terminalId}]\x1b[0m\r\n`);
      if (session.history.length > 0) {
        session.history.forEach(line => send(line));
      }

      request.signal.addEventListener("abort", () => {
        session.controllers.delete(controller);
      });
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache",
      "Connection": "keep-alive",
      "X-Accel-Buffering": "no",
    },
  });
}

export async function POST(request: NextRequest) {
  const auth = await getAuthContext(request);
  if (!auth) return new Response("Unauthorized", { status: 401 });

  const body = await request.json();
  const userId = auth.actorUuid;
  const terminalId = body.terminalId || "default";
  const sessionKey = `${userId}:${terminalId}`;
  const session = sessions.get(sessionKey);

  if (!session) return new Response("No session", { status: 404 });

  if (body.action === "kill") {
    session.process.kill();
    sessions.delete(sessionKey);
    return NextResponse.json({ success: true });
  }

  if (body.data && session.process.stdin && session.process.stdin.writable) {
    const data = body.data;
    const normalizedData = data.replace(/\r/g, "\n");
    session.process.stdin.write(normalizedData);
    
    // Manual echo for better UI responsiveness in spawn mode
    const encoder = new TextEncoder();
    const echoPayload = data === "\r" ? "\r\n" : data;
    const sseMessage = encoder.encode(`data: ${JSON.stringify(echoPayload)}\n\n`);
    session.controllers.forEach(c => { try { c.enqueue(sseMessage); } catch {} });
  }

  return NextResponse.json({ success: true });
}
