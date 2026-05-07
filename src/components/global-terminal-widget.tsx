"use client";

import { useState, useCallback } from "react";
import Image from "next/image";
import { Minus, X, Terminal, ChevronUp } from "lucide-react";
import { TerminalComponent } from "@/components/terminal";
import { cn } from "@/lib/utils";

type PanelState = "hidden" | "minimized" | "open";

export function GlobalTerminalWidget() {
  const [panelState, setPanelState] = useState<PanelState>("hidden");
  const [hasOpened, setHasOpened] = useState(false);

  const toggle = useCallback(() => {
    setPanelState((prev) => {
      if (prev === "hidden" || prev === "minimized") {
        setHasOpened(true);
        return "open";
      }
      return "minimized";
    });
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

  const isOpen = panelState === "open";
  const isMinimized = panelState === "minimized";
  const isHidden = panelState === "hidden";

  return (
    <>
      {/* ── Floating Button ── */}
      <div
        className="fixed z-[9999] cursor-pointer group"
        onClick={toggle}
        style={{
          right: "24px",
          bottom: "100px",
          top: "auto",
          left: "auto",
          position: "fixed",
        }}
      >
        <div className={cn(
          "relative transition-all duration-300",
          isOpen ? "scale-110" : "hover:scale-105 active:scale-95"
        )}>
          {/* Animated Glow Backlight */}
          {isOpen && (
            <div className="absolute inset-0 bg-blue-500/20 blur-xl rounded-full animate-pulse" />
          )}

          <div
            className={cn(
              "relative overflow-hidden rounded-xl border-2 bg-[#121212] shadow-2xl transition-all duration-500",
              isOpen ? "border-blue-500" : "border-white/10"
            )}
          >
            <Image
              src="/terminal-character.png"
              alt="Terminal"
              width={72}
              height={72}
              unoptimized
              className={cn(
                "block scale-[1.3] transition-all",
                // 核心动画：上下浮动 + 亮度闪烁
                "animate-[terminal-float_3s_ease-in-out_infinite]"
              )}
            />
          </div>

          {/* Status Badges */}
          {!isHidden && !isMinimized && (
            <div className="absolute -top-2 -right-2 flex h-6 w-6 items-center justify-center rounded-full bg-blue-500 shadow-lg border-2 border-[#0c0c0c] z-10">
              <Terminal size={12} className="text-white" />
            </div>
          )}
          {isMinimized && (
            <div className="absolute -top-2 -right-2 flex h-6 w-6 items-center justify-center rounded-full bg-yellow-500 shadow-lg border-2 border-[#0c0c0c] z-10">
              <ChevronUp size={12} className="text-white" />
            </div>
          )}
        </div>
      </div>

      {/* ── Terminal Main Panel ── */}
      <div
        className={cn(
          "fixed z-[10000] transition-all duration-500 cubic-bezier(0.23,1,0.32,1)",
          isHidden ? "opacity-0 translate-y-10 pointer-events-none scale-95" : "opacity-100 translate-y-0 scale-100"
        )}
        style={{
          right: "24px",
          bottom: "185px",
          top: "auto",
          left: "auto",
          width: isMinimized ? "240px" : "75vw",
          height: isMinimized ? "48px" : "70vh",
          maxWidth: isMinimized ? "none" : "1200px",
          maxHeight: isMinimized ? "none" : "800px",
          position: "fixed",
        }}
      >
        <div className="flex flex-col w-full h-full bg-[#0c0c0c] border border-white/10 shadow-[0_40px_80px_-20px_rgba(0,0,0,1)] rounded-2xl overflow-hidden backdrop-blur-xl">
          {/* Header */}
          <div 
            className="flex items-center gap-3 px-4 h-12 bg-white/5 border-b border-white/5 shrink-0 select-none cursor-pointer hover:bg-white/[0.08] transition-colors"
            onClick={isMinimized ? restore : undefined}
          >
            <Terminal size={16} className="text-blue-400" />
            <span className="text-[10px] font-black text-white/50 font-mono tracking-[0.2em] flex-1">
              SYSTEM TERMINAL v2.0 {isMinimized && "// MINIMIZED"}
            </span>
            
            <div className="flex items-center gap-2">
              {isMinimized ? (
                <button onClick={restore} className="p-1.5 rounded-lg hover:bg-white/10 text-white/40 hover:text-white"><ChevronUp size={16} /></button>
              ) : (
                <button onClick={minimize} className="p-1.5 rounded-lg hover:bg-white/10 text-white/40 hover:text-white"><Minus size={16} /></button>
              )}
              <button onClick={hide} className="p-1.5 rounded-lg hover:bg-red-500/20 text-white/40 hover:text-red-400"><X size={16} /></button>
            </div>
          </div>

          {/* Body Content */}
          <div className={cn("flex-1 w-full min-h-0 relative", isMinimized && "hidden")}>
             {hasOpened && (
               <div className="absolute inset-0 w-full h-full">
                 <TerminalComponent />
               </div>
             )}
          </div>
        </div>
      </div>

      <style jsx global>{`
        @keyframes terminal-float {
          0%, 100% { transform: translateY(0px) brightness(0.9); }
          50% { transform: translateY(-6px) brightness(1.2); filter: drop-shadow(0 0 5px rgba(59,130,246,0.4)); }
        }
      `}</style>
    </>
  );
}
