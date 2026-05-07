/* eslint-disable */
"use client";

import { useEffect, useRef, useState } from "react";
import "@xterm/xterm/css/xterm.css";
import { Plus, X, Terminal as TerminalIcon } from "lucide-react";
import { Button } from "./ui/button";
import { cn } from "@/lib/utils";

interface Tab {
  id: string;
  name: string;
}

export function TerminalComponent() {
  const [tabs, setTabs] = useState<Tab[]>([{ id: "default", name: "zsh" }]);
  const [activeTabId, setActiveTabId] = useState("default");

  const addTab = () => {
    const newId = Math.random().toString(36).substring(7);
    const newTab = { id: newId, name: `zsh` };
    setTabs([...tabs, newTab]);
    setActiveTabId(newId);
  };

  const removeTab = (e: React.MouseEvent, idToRemove: string) => {
    e.stopPropagation();
    if (tabs.length === 1) return;
    const newTabs = tabs.filter((tab) => tab.id !== idToRemove);
    setTabs(newTabs);
    if (activeTabId === idToRemove) {
      setActiveTabId(newTabs[newTabs.length - 1].id);
    }
  };

  return (
    <div className="flex flex-col h-full min-h-[600px] bg-[#0c0c0c] rounded-xl overflow-hidden border border-white/10 shadow-2xl ring-1 ring-white/5 font-mono">
      {/* Tab Bar */}
      <div className="flex items-center px-2 bg-[#1a1a1a] border-b border-white/5">
        <div className="flex-1 flex items-center overflow-x-auto no-scrollbar">
          {tabs.map((tab) => (
            <div
              key={tab.id}
              onClick={() => setActiveTabId(tab.id)}
              className={cn(
                "group relative flex items-center h-10 px-4 min-w-[120px] max-w-[200px] cursor-pointer transition-all duration-200 border-r border-white/5",
                activeTabId === tab.id 
                  ? "bg-[#0c0c0c] text-white shadow-[0_-2px_0_inset_#3b82f6]" 
                  : "text-white/40 hover:bg-white/5 hover:text-white/60"
              )}
            >
              <TerminalIcon size={14} className="mr-2 shrink-0" />
              <span className="text-[11px] font-medium truncate uppercase tracking-wider">{tab.name}</span>
              {tabs.length > 1 && (
                <button
                  onClick={(e) => removeTab(e, tab.id)}
                  className="ml-auto p-0.5 rounded-sm opacity-0 group-hover:opacity-100 hover:bg-white/10 transition-all"
                >
                  <X size={12} />
                </button>
              )}
            </div>
          ))}
          <Button
            variant="ghost"
            size="icon"
            onClick={addTab}
            className="h-8 w-8 ml-2 text-white/40 hover:text-white hover:bg-white/5"
          >
            <Plus size={16} />
          </Button>
        </div>
      </div>

      {/* Terminal Viewport */}
      <div className="flex-1 relative bg-black">
        {tabs.map((tab) => (
          <div
            key={tab.id}
            className={cn(
              "absolute inset-0 transition-opacity duration-200",
              activeTabId === tab.id ? "opacity-100 z-10" : "opacity-0 z-0 pointer-events-none"
            )}
          >
            <TerminalInstance terminalId={tab.id} isActive={activeTabId === tab.id} />
          </div>
        ))}
      </div>
    </div>
  );
}

function TerminalInstance({ terminalId, isActive }: { terminalId: string; isActive: boolean }) {
  const terminalRef = useRef<HTMLDivElement>(null);
  const termInstance = useRef<any>(null);
  const fitAddonRef = useRef<any>(null);
  const wsRef = useRef<WebSocket | null>(null);
  const [status, setStatus] = useState<"connecting" | "connected" | "disconnected">("connecting");

  const refreshTerminal = () => {
    const term = termInstance.current;
    const fitAddon = fitAddonRef.current;
    const el = terminalRef.current;
    if (!term || !fitAddon || !el || el.offsetWidth === 0) return;
    fitAddon.fit();
    // Force xterm to repaint all visible rows to clear ghost characters
    term.refresh(0, term.rows - 1);
    term.scrollToBottom();
  };

  useEffect(() => {
    let isMounted = true;

    const startTerminal = async () => {
      if (!terminalRef.current) return;

      try {
        const { Terminal } = await import("@xterm/xterm");
        const { FitAddon } = await import("@xterm/addon-fit");

        if (!isMounted || !terminalRef.current) return;

        const term = new Terminal({
          cursorBlink: true,
          fontSize: 13,
          fontFamily: '"Fira Code", Menlo, Monaco, "Courier New", monospace',
          theme: {
            background: "#0c0c0c",
            foreground: "#cccccc",
            cursor: "#3b82f6",
            selectionBackground: "rgba(59, 130, 246, 0.3)",
          },
          allowProposedApi: true
        });

        const fitAddon = new FitAddon();
        term.loadAddon(fitAddon);
        term.open(terminalRef.current);
        
        termInstance.current = term;
        fitAddonRef.current = fitAddon;

        // Wait for container to have real dimensions before fitting
        const observer = new ResizeObserver(() => {
          if (terminalRef.current && terminalRef.current.offsetWidth > 0) {
            fitAddon.fit();
            term.refresh(0, term.rows - 1);
          }
        });
        if (terminalRef.current) observer.observe(terminalRef.current);

        // Initial fit with longer delay to ensure DOM is ready
        setTimeout(() => { if (isMounted) { fitAddon.fit(); term.refresh(0, term.rows - 1); } }, 200);

        // CONNECT VIA WEBSOCKET to Standalone Server
        const ws = new WebSocket(`ws://localhost:3001?terminalId=${terminalId}`);
        wsRef.current = ws;

        ws.onopen = () => {
          if (isMounted) setStatus("connected");
          term.write("\x1b[32m[Connected to Standalone Terminal Server]\x1b[0m\r\n");
          // Send current terminal size so PTY starts with correct dimensions
          if (fitAddonRef.current) {
            fitAddonRef.current.fit();
            ws.send(JSON.stringify({ type: 'resize', cols: term.cols, rows: term.rows }));
          }
        };

        ws.onmessage = (event) => {
          if (isMounted) term.write(event.data);
        };

        ws.onclose = () => {
          if (isMounted) {
            setStatus("disconnected");
            term.write("\r\n\x1b[31m[Disconnected from Server]\x1b[0m\r\n");
          }
        };

        term.onData((data: string) => {
          if (ws.readyState === WebSocket.OPEN) {
            ws.send(data);
          }
        });

        term.onResize(({ cols, rows }) => {
          if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
            wsRef.current.send(JSON.stringify({ type: 'resize', cols, rows }));
          }
        });

      } catch (err) {
        console.error("Terminal initialization failed", err);
      }
    };

    startTerminal();

    const handleResize = () => {
      if (fitAddonRef.current) fitAddonRef.current.fit();
    };

    window.addEventListener("resize", handleResize);

    return () => {
      isMounted = false;
      window.removeEventListener("resize", handleResize);
      if (wsRef.current) wsRef.current.close();
      if (termInstance.current) termInstance.current.dispose();
    };
  }, [terminalId]);

  useEffect(() => {
    if (isActive) {
      // First pass: fit after layout settles
      const timer = setTimeout(() => {
        requestAnimationFrame(() => {
          refreshTerminal();
          // Second pass to handle any race conditions with opacity transition
          requestAnimationFrame(() => refreshTerminal());
        });
      }, 100);
      return () => clearTimeout(timer);
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isActive]);

  return (
    <div className="w-full h-full p-2 overflow-hidden relative">
      <div ref={terminalRef} className="w-full h-full" />
      {status === "connecting" && (
        <div className="absolute inset-0 flex items-center justify-center bg-black/50 text-white/50 text-xs">
          Connecting to terminal server...
        </div>
      )}
    </div>
  );
}
