"use client";

import { useEffect, useRef, useState } from "react";
import { io, type Socket } from "socket.io-client";
import type {
  PremiereEventDTO,
  PremiereAccessDTO,
  PremiereRoomState,
  PremiereChatMessage,
  PremiereViewer,
  PremierePlayback,
} from "@/lib/types";

export function PremiereRoom({
  premiere,
  access,
  onClose,
}: {
  premiere: PremiereEventDTO;
  access: PremiereAccessDTO;
  onClose: () => void;
}) {
  const [room, setRoom] = useState<PremiereRoomState | null>(null);
  const [connected, setConnected] = useState(false);
  const [chatInput, setChatInput] = useState("");
  const [position, setPosition] = useState(0);
  const socketRef = useRef<Socket | null>(null);

  useEffect(() => {
    const socket = io("/?XTransformPort=3003", {
      transports: ["websocket", "polling"],
      forceNew: true,
      reconnection: true,
      reconnectionAttempts: 5,
      reconnectionDelay: 1000,
    });
    socketRef.current = socket;

    socket.on("connect", () => {
      setConnected(true);
      socket.emit("join-room", {
        premiereId: premiere.id,
        viewer: { name: access.viewerName, role: access.viewerRole },
        durationSec: premiere.release.durationSec,
      });
    });
    socket.on("disconnect", () => setConnected(false));
    socket.on("room-state", (state: PremiereRoomState) => {
      setRoom(state);
      setPosition(state.playback.positionSec);
    });
    socket.on("viewer-joined", (v: PremiereViewer) => {
      setRoom((r) => (r ? { ...r, viewers: [...r.viewers.filter((x) => x.id !== v.id), v] } : r));
    });
    socket.on("viewer-left", ({ viewerId }: { viewerId: string }) => {
      setRoom((r) => (r ? { ...r, viewers: r.viewers.filter((x) => x.id !== viewerId) } : r));
    });
    socket.on("chat-message", (msg: PremiereChatMessage) => {
      setRoom((r) => (r ? { ...r, chat: [...r.chat.slice(-49), msg] } : r));
    });
    socket.on("playback-update", (pb: PremierePlayback) => {
      setRoom((r) => (r ? { ...r, playback: pb } : r));
      setPosition(pb.positionSec);
    });

    return () => {
      socket.disconnect();
      socketRef.current = null;
    };
  }, [premiere.id, access.viewerName, access.viewerRole, premiere.release.durationSec]);

  useEffect(() => {
    if (!room?.playback.isPlaying) return;
    const interval = setInterval(() => {
      setPosition((p) => {
        const next = p + 1;
        if (next >= room.playback.durationSec) return room.playback.durationSec;
        return next;
      });
    }, 1000);
    return () => clearInterval(interval);
  }, [room?.playback.isPlaying, room?.playback.durationSec]);

  function sendChat() {
    if (!chatInput.trim() || !socketRef.current) return;
    socketRef.current.emit("chat", { premiereId: premiere.id, content: chatInput });
    setChatInput("");
  }

  function artistControl(action: "play" | "pause" | "seek", positionSec?: number) {
    if (!socketRef.current) return;
    socketRef.current.emit("artist-control", { premiereId: premiere.id, action, positionSec });
  }

  const isArtist = access.isArtist;
  const viewers = room?.viewers ?? [];
  const chat = room?.chat ?? [];
  const playback = room?.playback;
  const isPlaying = playback?.isPlaying ?? false;
  const durationSec = premiere.release.durationSec;

  function fmt(s: number): string {
    const m = Math.floor(s / 60);
    const r = Math.floor(s % 60);
    return `${m}:${r < 10 ? "0" : ""}${r}`;
  }

  return (
    <div className="fixed inset-0 z-50 bg-base/95 backdrop-blur-sm overflow-y-auto">
      <div className="max-w-[1200px] mx-auto px-6 py-8 min-h-screen flex flex-col">
        <div className="flex items-center justify-between gap-4 mb-6 flex-wrap">
          <div>
            <div className="flex items-center gap-2 text-premiere mb-2">
              <span className="premiere-dot" aria-hidden />
              Premiere · live now
            </div>
            <h1 className="font-display text-[clamp(28px,5vw,48px)] uppercase leading-none tracking-[0.02em]">
              {premiere.title}
            </h1>
            <p className="text-[13px] text-dim mt-2">
              <span className="text-gold">{premiere.artist.stageName}</span> · {premiere.release.title}
              {" · "}connected {connected ? "✓" : "…"}
            </p>
          </div>
          <button
            onClick={onClose}
            className="font-mono-ui text-[11px] tracking-[0.14em] uppercase text-faint border border-line rounded-[5px] px-3 py-1.5 hover:text-bone hover:border-[var(--dim)] transition-colors"
          >
            ✕ Leave
          </button>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-[1fr_320px] gap-6 flex-1">
          <div className="flex flex-col gap-4">
            <div className="relative w-full aspect-[2/1] rounded-md overflow-hidden border border-line bg-black">
              <div className="absolute inset-0" style={{ background: premiere.release.videoStill ?? "#000" }} />
              <div
                className="absolute inset-0 pointer-events-none opacity-40 mix-blend-soft-light"
                style={{
                  backgroundImage:
                    "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='160' height='160'%3E%3Cfilter id='m'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.8' numOctaves='2'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23m)'/%3E%3C/svg%3E\")",
                }}
              />
              <div className="absolute top-4 left-4 flex items-center gap-2 font-mono-ui text-[10px] tracking-[0.16em] uppercase text-bone border border-[rgba(181,85,58,0.6)] rounded-[3px] px-2.5 py-1.5 bg-[rgba(181,85,58,0.3)] backdrop-blur-sm">
                <span className="w-1.5 h-1.5 rounded-full bg-[var(--clay)] animate-pulse" />
                LIVE · {viewers.length} {viewers.length === 1 ? "viewer" : "viewers"}
              </div>
              <div className="absolute left-0 right-0 bottom-0 px-4 py-3.5 flex items-center gap-3 bg-gradient-to-t from-[rgba(15,11,8,0.85)] to-transparent">
                {isArtist && (
                  <button
                    onClick={() => artistControl(isPlaying ? "pause" : "play")}
                    className="w-9 h-9 rounded-full border border-[rgba(239,231,216,0.7)] bg-[rgba(20,16,12,0.5)] flex items-center justify-center hover:border-[var(--gold)] transition-colors"
                    aria-label={isPlaying ? "Pause for everyone" : "Play for everyone"}
                  >
                    <svg viewBox="0 0 24 24" className="w-4 h-4 fill-bone">
                      {isPlaying ? <path d="M6 5h4v14H6zM14 5h4v14h-4z" /> : <path d="M8 5v14l11-7z" />}
                    </svg>
                  </button>
                )}
                <span className="font-mono-ui text-[11px] text-dim min-w-[42px]">{fmt(position)}</span>
                <div
                  className="flex-1 h-[3px] rounded-sm bg-[rgba(239,231,216,0.2)] relative overflow-hidden cursor-pointer"
                  onClick={(e) => {
                    if (!isArtist) return;
                    const rect = e.currentTarget.getBoundingClientRect();
                    const pct = (e.clientX - rect.left) / rect.width;
                    artistControl("seek", pct * durationSec);
                  }}
                  title={isArtist ? "Click to seek (synced for everyone)" : "Artist controls playback"}
                >
                  <div className="absolute left-0 top-0 bottom-0 bg-gold transition-[width] duration-200" style={{ width: `${(position / durationSec) * 100}%` }} />
                </div>
                <span className="font-mono-ui text-[11px] text-dim min-w-[42px] text-right">{fmt(durationSec)}</span>
              </div>
            </div>
            <p className="text-[12px] text-faint">
              {isArtist
                ? "You control playback for everyone. Click the play button to start the synchronized listen, or click anywhere on the scrubber to seek."
                : `Playback is synchronized — everyone hears the same moment at the same time. ${premiere.artist.stageName} controls the room.`}
            </p>
          </div>

          <div className="flex flex-col gap-4 lg:max-h-[calc(100vh-200px)]">
            <div className="bg-panel border border-line rounded-lg p-4">
              <h3 className="font-mono-ui text-[10px] tracking-[0.18em] uppercase text-faint mb-3">
                In the room ({viewers.length})
              </h3>
              <div className="space-y-1.5 max-h-32 overflow-y-auto">
                {viewers.length === 0 && <p className="text-[12px] text-faint">No one here yet.</p>}
                {viewers.map((v) => (
                  <div key={v.id} className="flex items-center gap-2 text-[13px]">
                    <span className={`w-1.5 h-1.5 rounded-full ${v.isArtist ? "bg-gold" : "bg-[var(--green)]"}`} />
                    <span className={v.isArtist ? "text-gold font-medium" : "text-bone"}>{v.name}</span>
                    {v.isArtist && <span className="font-mono-ui text-[9px] tracking-[0.14em] uppercase text-faint ml-auto">artist</span>}
                  </div>
                ))}
              </div>
            </div>
            <div className="bg-panel border border-line rounded-lg flex flex-col flex-1 min-h-0">
              <h3 className="font-mono-ui text-[10px] tracking-[0.18em] uppercase text-faint p-4 pb-2">Live chat</h3>
              <div className="flex-1 overflow-y-auto px-4 pb-3 space-y-2 min-h-[200px]">
                {chat.length === 0 && <p className="text-[12px] text-faint py-4 text-center">Be the first to say something.</p>}
                {chat.map((m) => (
                  <div key={m.id} className={m.type === "system" ? "text-[11px] text-faint italic" : "text-[13px]"}>
                    {m.type === "system" ? (
                      <span>{m.content}</span>
                    ) : (
                      <>
                        <span className="text-dim font-mono-ui text-[11px] mr-1.5">
                          {new Date(m.timestamp).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" })}
                        </span>
                        <span className="text-bone font-medium">{m.name}:</span>{" "}
                        <span className="text-bone">{m.content}</span>
                      </>
                    )}
                  </div>
                ))}
              </div>
              <div className="p-3 border-t border-line flex gap-2">
                <input
                  type="text"
                  value={chatInput}
                  onChange={(e) => setChatInput(e.target.value)}
                  onKeyDown={(e) => { if (e.key === "Enter") sendChat(); }}
                  placeholder="Say something…"
                  maxLength={500}
                  className="flex-1 bg-base border border-line rounded-md px-3 py-1.5 text-[13px] text-bone placeholder:text-faint focus:border-[var(--gold)] focus:outline-none"
                />
                <button
                  onClick={sendChat}
                  disabled={!chatInput.trim()}
                  className="font-mono-ui text-[11px] tracking-[0.1em] uppercase text-bone border border-line rounded-md px-3 py-1.5 hover:border-[var(--gold)] hover:text-gold transition-colors disabled:opacity-50"
                >
                  Send
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
