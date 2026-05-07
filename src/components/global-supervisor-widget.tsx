"use client";

import { useState, useCallback } from "react";
import Image from "next/image";
import { Minus, X, Settings, ChevronUp, RefreshCcw } from "lucide-react";
import { cn } from "@/lib/utils";

type PanelState = "hidden" | "minimized" | "open";

export function GlobalSupervisorWidget() {
  const [panelState, setPanelState] = useState<PanelState>("hidden");

  const toggle = useCallback(() => {
    setPanelState((prev) => (prev === "hidden" || prev === "minimized" ? "open" : "minimized"));
  }, []);

  const hide = useCallback((e: React.MouseEvent) => {
    e.stopPropagation();
    setPanelState("hidden");
  }, []);

  const minimize = useCallback((e: React.MouseEvent) => {
    e.stopPropagation();
    setPanelState("minimized");
  }, []);

  const restore = useCallback((e: React.MouseEvent) => {
    e.stopPropagation();
    setPanelState("open");
  }, []);

  const reload = useCallback((e: React.MouseEvent) => {
    e.stopPropagation();
    const iframe = document.getElementById('supervisor-iframe') as HTMLIFrameElement;
    if (iframe) iframe.src = iframe.src;
  }, []);

  const isOpen = panelState === "open";
  const isMinimized = panelState === "minimized";
  const isHidden = panelState === "hidden";

  return (
    <>
      {/* ── Floating Button ── */}
      {/* Positioned above terminal button (100px + 80px = 180px) */}
      <div
        className="fixed z-[9999] cursor-pointer group"
        onClick={toggle}
        style={{
          right: "24px",
          bottom: "180px",
          top: "auto",
          left: "auto",
          position: "fixed",
        }}
        title="服务管理 (Supervisor)"
      >
        <div className={cn(
          "relative transition-all duration-300",
          isOpen ? "scale-110" : "hover:scale-105 active:scale-95"
        )}>
          {/* Animated Glow Backlight */}
          {isOpen && (
            <div className="absolute inset-0 bg-orange-500/20 blur-xl rounded-full animate-pulse" />
          )}

          <div
            className={cn(
              "relative overflow-hidden rounded-xl border-2 bg-[#121212] shadow-2xl transition-all duration-500",
              isOpen ? "border-orange-500" : "border-white/10"
            )}
          >
            <Image
              src="/supervisor-character.png"
              alt="Supervisor"
              width={72}
              height={72}
              unoptimized
              className={cn(
                "block scale-[1.1] transition-all",
                "animate-[supervisor-float_4s_ease-in-out_infinite]"
              )}
            />
          </div>

          {/* Status Badges */}
          {!isHidden && !isMinimized && (
            <div className="absolute -top-2 -right-2 flex h-6 w-6 items-center justify-center rounded-full bg-orange-500 shadow-lg border-2 border-[#0c0c0c] z-10">
              <Settings size={12} className="text-white" />
            </div>
          )}
        </div>
      </div>

      {/* ── Supervisor Main Panel ── */}
      <div
        className={cn(
          "fixed z-[10000] transition-all duration-500 cubic-bezier(0.23,1,0.32,1)",
          isHidden ? "opacity-0 translate-y-10 pointer-events-none scale-95" : "opacity-100 translate-y-0 scale-100"
        )}
        style={{
          right: "24px",
          bottom: "265px", // Above icons
          top: "auto",
          left: "auto",
          width: isMinimized ? "240px" : "80vw",
          height: isMinimized ? "48px" : "75vh",
          maxWidth: isMinimized ? "none" : "1200px",
          maxHeight: isMinimized ? "none" : "900px",
          position: "fixed",
        }}
      >
        <div className="flex flex-col w-full h-full bg-[#1a1a1a] border border-orange-500/20 shadow-[0_40px_80px_-20px_rgba(0,0,0,1)] rounded-2xl overflow-hidden backdrop-blur-xl">
          {/* Header */}
          <div 
            className="flex items-center gap-3 px-4 h-12 bg-white/5 border-b border-white/5 shrink-0 select-none cursor-pointer hover:bg-white/[0.08] transition-colors"
            onClick={isMinimized ? restore : undefined}
          >
            <Settings size={16} className="text-orange-400" />
            <span className="text-[10px] font-black text-white/50 font-mono tracking-[0.2em] flex-1">
              SUPERVISOR CONTROL PANEL {isMinimized && "// MINIMIZED"}
            </span>
            
            <div className="flex items-center gap-2">
              {!isMinimized && (
                <button onClick={reload} className="p-1.5 rounded-lg hover:bg-white/10 text-white/40 hover:text-white" title="刷新状态">
                  <RefreshCcw size={14} />
                </button>
              )}
              {isMinimized ? (
                <button onClick={restore} className="p-1.5 rounded-lg hover:bg-white/10 text-white/40 hover:text-white"><ChevronUp size={16} /></button>
              ) : (
                <button onClick={minimize} className="p-1.5 rounded-lg hover:bg-white/10 text-white/40 hover:text-white"><Minus size={16} /></button>
              )}
              <button onClick={hide} className="p-1.5 rounded-lg hover:bg-red-500/20 text-white/40 hover:text-red-400"><X size={16} /></button>
            </div>
          </div>

          {/* Iframe Content */}
          <div className={cn("flex-1 w-full min-h-0 relative bg-white", isMinimized && "hidden")}>
             <iframe 
                id="supervisor-iframe"
                src="http://127.0.0.1:9001" 
                className="absolute inset-0 w-full h-full border-none"
                title="Supervisor Status"
             />
          </div>
        </div>
      </div>

      <style jsx global>{`
        @keyframes supervisor-float {
          0%, 100% { transform: translateY(0px) scale(1); }
          50% { transform: translateY(-4px) scale(1.02); filter: drop-shadow(0 0 8px rgba(249,115,22,0.3)); }
        }
      `}</style>
    </>
  );
}
