"use client";

// ArtistOnboardingModal — first-run artist setup.
// Stage name (required) + bio (optional). Pre-fills from /api/artist/profile
// so a returning artist can edit. Saves via PATCH /api/artist/profile with
// onboardingComplete: true.
import { useEffect, useState } from "react";
import { useToast } from "@/hooks/use-toast";

export function ArtistOnboardingModal({ onClose }: { onClose?: () => void }) {
  const [stageName, setStageName] = useState("");
  const [bio, setBio] = useState("");
  const [profileImageUrl, setProfileImageUrl] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const { toast } = useToast();

  useEffect(() => {
    let cancelled = false;
    fetch("/api/artist/profile", { credentials: "same-origin" })
      .then((r) => r.json())
      .then((d) => {
        if (cancelled) return;
        if (d.artist) {
          setStageName(d.artist.stageName ?? "");
          setBio(d.artist.bio ?? "");
          setProfileImageUrl(d.artist.profileImageUrl ?? "");
        }
        setLoading(false);
      })
      .catch(() => {
        if (cancelled) return;
        setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  async function save() {
    if (!stageName.trim()) {
      toast({
        title: "Stage name required",
        description: "Pick the name your fans will see.",
        variant: "destructive",
      });
      return;
    }
    setSaving(true);
    try {
      const res = await fetch("/api/artist/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          stageName: stageName.trim(),
          bio: bio.trim() || null,
          profileImageUrl: profileImageUrl.trim() || null,
          onboardingComplete: true,
        }),
        credentials: "same-origin",
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        toast({
          title: "Couldn't save",
          description: data.error ?? "Try again.",
          variant: "destructive",
        });
        return;
      }
      toast({ title: "✦ Profile saved", description: "Your artist page is live." });
      onClose?.();
    } finally {
      setSaving(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      style={{ background: "rgba(10,8,6,0.78)", backdropFilter: "blur(4px)" }}
    >
      <div className="bg-panel border border-line rounded-lg w-full max-w-[520px] overflow-hidden">
        {/* Header */}
        <div className="p-6 border-b border-line-soft">
          <p className="text-eyebrow mb-2">Artist onboarding</p>
          <h2 className="font-display text-[32px] uppercase leading-none tracking-[0.02em] text-bone">
            Set up your page
          </h2>
          <p className="text-[13px] text-dim mt-2">
            Pick the name your fans will see. You can change everything later.
          </p>
        </div>

        {/* Body */}
        <div className="p-6 space-y-4">
          {loading ? (
            <div className="space-y-3">
              <div className="h-12 bg-panel-2 rounded animate-pulse" />
              <div className="h-24 bg-panel-2 rounded animate-pulse" />
            </div>
          ) : (
            <>
              <div>
                <label
                  htmlFor="onboarding-stage-name"
                  className="font-mono-ui text-[10px] tracking-[0.16em] uppercase text-faint block mb-1.5"
                >
                  Stage name <span className="text-clay">*</span>
                </label>
                <input
                  id="onboarding-stage-name"
                  type="text"
                  value={stageName}
                  onChange={(e) => setStageName(e.target.value)}
                  maxLength={80}
                  placeholder="e.g. Selah Blue"
                  className="w-full bg-base border border-line rounded px-3 py-2.5 text-bone text-[15px] focus:border-[var(--gold)] focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="onboarding-bio"
                  className="font-mono-ui text-[10px] tracking-[0.16em] uppercase text-faint block mb-1.5"
                >
                  Bio <span className="text-faint">(optional)</span>
                </label>
                <textarea
                  id="onboarding-bio"
                  value={bio}
                  onChange={(e) => setBio(e.target.value)}
                  maxLength={2000}
                  rows={4}
                  placeholder="A short intro for your fans…"
                  className="w-full bg-base border border-line rounded px-3 py-2.5 text-bone text-[14px] focus:border-[var(--gold)] focus:outline-none resize-none leading-relaxed"
                />
              </div>

              <div>
                <label
                  htmlFor="onboarding-avatar"
                  className="font-mono-ui text-[10px] tracking-[0.16em] uppercase text-faint block mb-1.5"
                >
                  Profile image URL <span className="text-faint">(optional)</span>
                </label>
                <input
                  id="onboarding-avatar"
                  type="url"
                  value={profileImageUrl}
                  onChange={(e) => setProfileImageUrl(e.target.value)}
                  placeholder="https://…"
                  className="w-full bg-base border border-line rounded px-3 py-2.5 text-bone text-[14px] focus:border-[var(--gold)] focus:outline-none"
                />
              </div>
            </>
          )}
        </div>

        {/* Footer */}
        <div className="p-6 border-t border-line-soft flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            disabled={saving}
            className="font-mono-ui text-[11px] tracking-[0.14em] uppercase text-bone border border-line rounded-md px-4 py-2.5 hover:border-[var(--gold)] hover:text-gold transition-colors disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={save}
            disabled={saving || loading || !stageName.trim()}
            className="btn-gold disabled:opacity-50 disabled:cursor-not-allowed"
            style={{ padding: "10px 22px", fontSize: 13 }}
          >
            {saving ? "Saving…" : "Save & continue"}
          </button>
        </div>
      </div>
    </div>
  );
}
