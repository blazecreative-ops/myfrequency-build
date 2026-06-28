"use client";

// PostComposer — textarea (max 1000 chars) + "Post" button.
// Submits to POST /api/artist/posts. Toasts on success, clears the field,
// and fires onPosted() so the parent can refresh its list.
import { useState } from "react";
import { useToast } from "@/hooks/use-toast";

const MAX_LEN = 1000;

export function PostComposer({ onPosted }: { onPosted?: () => void }) {
  const [content, setContent] = useState("");
  const [posting, setPosting] = useState(false);
  const { toast } = useToast();

  const remaining = MAX_LEN - content.length;
  const tooLong = content.length > MAX_LEN;
  const canPost = content.trim().length > 0 && !tooLong && !posting;

  async function submit() {
    if (!canPost) return;
    setPosting(true);
    try {
      const res = await fetch("/api/artist/posts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ content: content.trim() }),
        credentials: "same-origin",
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        toast({
          title: "Couldn't post",
          description: data.error ?? "Try again.",
          variant: "destructive",
        });
        return;
      }
      toast({ title: "✦ Posted", description: "Your followers will see this in their feed." });
      setContent("");
      onPosted?.();
    } finally {
      setPosting(false);
    }
  }

  return (
    <div className="border border-line rounded-md bg-panel p-4">
      <textarea
        value={content}
        onChange={(e) => setContent(e.target.value)}
        placeholder="Share an update with your followers…"
        maxLength={MAX_LEN + 50} // allow overflow so the counter can flag it
        rows={4}
        className="w-full bg-transparent resize-none text-[14px] text-bone placeholder:text-faint focus:outline-none leading-relaxed"
      />
      <div className="flex items-center justify-between mt-3 pt-3 border-t border-line-soft">
        <span
          className={
            tooLong
              ? "font-mono-ui text-[10px] tracking-[0.14em] uppercase text-clay"
              : remaining < 100
              ? "font-mono-ui text-[10px] tracking-[0.14em] uppercase text-gold"
              : "font-mono-ui text-[10px] tracking-[0.14em] uppercase text-faint"
          }
        >
          {remaining} chars left
        </span>
        <button
          type="button"
          onClick={submit}
          disabled={!canPost}
          className="btn-gold disabled:opacity-50 disabled:cursor-not-allowed"
          style={{ padding: "10px 20px", fontSize: 13 }}
        >
          {posting ? "Posting…" : "Post"}
        </button>
      </div>
    </div>
  );
}
