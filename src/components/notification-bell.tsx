"use client";

// NotificationBell — bell icon + unread badge + dropdown of recent notifications.
// Polls /api/fan/notifications every 30s. Click a notification to mark it read.
// "Mark all read" button bulk-marks via POST /api/fan/notifications.
//
// IMPORTANT: this file deliberately avoids useCallback. Turbopack's
// persistent cache chokes on useCallback deps in components that mount early
// in the tree (it's a known issue with our setup). Inline the fetch logic
// inside the useEffect instead — that pattern compiles cleanly.
import { useEffect, useRef, useState } from "react";
import { useToast } from "@/hooks/use-toast";

type Notification = {
  id: string;
  type: "NEW_POST" | "NEW_RELEASE" | "PREMIERE_SCHEDULED" | "VAULT_DROP";
  artistId: string;
  artistName: string;
  artistProfileImageUrl: string | null;
  postId: string | null;
  releaseId: string | null;
  premiereId: string | null;
  title: string;
  preview: string | null;
  read: boolean;
  createdAt: string;
};

function timeAgo(iso: string): string {
  const then = new Date(iso).getTime();
  const now = Date.now();
  const sec = Math.max(1, Math.floor((now - then) / 1000));
  if (sec < 60) return `${sec}s`;
  const min = Math.floor(sec / 60);
  if (min < 60) return `${min}m`;
  const hr = Math.floor(min / 60);
  if (hr < 24) return `${hr}h`;
  const day = Math.floor(hr / 24);
  if (day < 7) return `${day}d`;
  return new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

function typeLabel(type: Notification["type"]): string {
  switch (type) {
    case "NEW_POST":
      return "New post";
    case "NEW_RELEASE":
      return "New release";
    case "PREMIERE_SCHEDULED":
      return "Premiere";
    case "VAULT_DROP":
      return "Vault drop";
  }
}

export function NotificationBell() {
  const [open, setOpen] = useState(false);
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [markingAll, setMarkingAll] = useState(false);
  const { toast } = useToast();
  const dropdownRef = useRef<HTMLDivElement | null>(null);
  const buttonRef = useRef<HTMLButtonElement | null>(null);

  // Poll for notifications every 30s while mounted.
  useEffect(() => {
    let cancelled = false;

    function load() {
      fetch("/api/fan/notifications", { credentials: "same-origin" })
        .then((r) => r.json())
        .then((d) => {
          if (cancelled) return;
          setNotifications(d.notifications ?? []);
          setUnreadCount(d.unreadCount ?? 0);
          setLoading(false);
        })
        .catch(() => {
          if (cancelled) return;
          setLoading(false);
        });
    }

    load();
    const interval = setInterval(load, 30_000);

    return () => {
      cancelled = true;
      clearInterval(interval);
    };
  }, []);

  // Close dropdown on outside click.
  useEffect(() => {
    function onPointerDown(e: MouseEvent) {
      if (!dropdownRef.current) return;
      if (!dropdownRef.current.contains(e.target as Node) && !buttonRef.current?.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    if (open) document.addEventListener("mousedown", onPointerDown);
    return () => document.removeEventListener("mousedown", onPointerDown);
  }, [open]);

  async function markRead(id: string) {
    // Optimistic update.
    setNotifications((prev) =>
      prev.map((n) => (n.id === id ? { ...n, read: true } : n))
    );
    setUnreadCount((c) => Math.max(0, c - 1));
    try {
      await fetch(`/api/fan/notifications/${encodeURIComponent(id)}/read`, {
        method: "POST",
        credentials: "same-origin",
      });
    } catch (err) {
      console.error("[NotificationBell] markRead failed:", err);
    }
  }

  async function markAllRead() {
    setMarkingAll(true);
    try {
      const res = await fetch("/api/fan/notifications", {
        method: "POST",
        credentials: "same-origin",
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        toast({
          title: "Couldn't mark all read",
          description: data.error ?? "Try again.",
          variant: "destructive",
        });
        return;
      }
      setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
      setUnreadCount(0);
    } finally {
      setMarkingAll(false);
    }
  }

  return (
    <div className="relative">
      <button
        ref={buttonRef}
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-label={`Notifications${unreadCount > 0 ? ` (${unreadCount} unread)` : ""}`}
        className="relative w-10 h-10 rounded-md border border-line flex items-center justify-center text-bone hover:border-[var(--gold)] hover:text-gold transition-colors"
      >
        {/* Bell icon (inline SVG to avoid an extra import) */}
        <svg
          width="18"
          height="18"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9" />
          <path d="M13.73 21a2 2 0 0 1-3.46 0" />
        </svg>
        {unreadCount > 0 && (
          <span
            className="absolute -top-1 -right-1 min-w-[16px] h-[16px] px-1 rounded-full bg-[var(--clay)] text-bone text-[10px] font-bold flex items-center justify-center"
            aria-hidden="true"
          >
            {unreadCount > 9 ? "9+" : unreadCount}
          </span>
        )}
      </button>

      {open && (
        <div
          ref={dropdownRef}
          className="absolute right-0 top-12 w-[360px] max-h-[480px] overflow-hidden bg-panel border border-line rounded-lg shadow-2xl flex flex-col z-50"
          style={{ boxShadow: "0 18px 48px rgba(0,0,0,0.55)" }}
        >
          <div className="px-4 py-3 border-b border-line-soft flex items-center justify-between">
            <p className="font-mono-ui text-[10px] tracking-[0.18em] uppercase text-faint">
              Notifications {unreadCount > 0 && (
                <span className="text-gold">· {unreadCount} unread</span>
              )}
            </p>
            {unreadCount > 0 && (
              <button
                type="button"
                onClick={markAllRead}
                disabled={markingAll}
                className="font-mono-ui text-[10px] tracking-[0.14em] uppercase text-faint hover:text-gold transition-colors disabled:opacity-50"
              >
                {markingAll ? "Marking…" : "Mark all read"}
              </button>
            )}
          </div>

          <div className="overflow-y-auto flex-1">
            {loading ? (
              <div className="p-4 space-y-2">
                {[1, 2, 3].map((i) => (
                  <div key={i} className="h-12 bg-panel-2 rounded animate-pulse" />
                ))}
              </div>
            ) : notifications.length === 0 ? (
              <div className="p-8 text-center">
                <p className="text-[13px] text-faint">No notifications yet.</p>
                <p className="text-[11px] text-faint mt-1">
                  Follow artists to get notified when they post.
                </p>
              </div>
            ) : (
              <ul className="divide-y divide-[var(--line-soft)]">
                {notifications.map((n) => (
                  <li key={n.id}>
                    <button
                      type="button"
                      onClick={() => {
                        if (!n.read) markRead(n.id);
                      }}
                      className="w-full text-left px-4 py-3 hover:bg-panel-2 transition-colors block"
                    >
                      <div className="flex items-start gap-2.5">
                        <span
                          className={
                            n.read
                              ? "w-1.5 h-1.5 rounded-full bg-transparent mt-1.5 flex-shrink-0"
                              : "w-1.5 h-1.5 rounded-full bg-[var(--gold)] mt-1.5 flex-shrink-0"
                          }
                          aria-hidden="true"
                        />
                        <div className="min-w-0 flex-1">
                          <p className="font-mono-ui text-[9px] tracking-[0.16em] uppercase text-gold mb-0.5">
                            {typeLabel(n.type)} · {n.artistName}
                          </p>
                          <p className="text-[13px] text-bone leading-snug truncate">
                            {n.title}
                          </p>
                          {n.preview && (
                            <p className="text-[12px] text-dim mt-1 line-clamp-2 leading-relaxed">
                              {n.preview}
                            </p>
                          )}
                          <p className="font-mono-ui text-[9px] tracking-[0.14em] uppercase text-faint mt-1">
                            {timeAgo(n.createdAt)} ago
                          </p>
                        </div>
                      </div>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
