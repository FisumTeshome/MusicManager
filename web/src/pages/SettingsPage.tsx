import React, { useState } from "react";
import { Keyboard, LogOut, Moon, Sun, User as UserIcon } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { Button, Input } from "../components/ui/primitives";
import { useAuth } from "../contexts/AuthContext";
import { useTheme } from "../contexts/ThemeContext";
import { cn } from "../lib/utils";

export function SettingsPage() {
  const { user, updateProfile, logout } = useAuth();
  const { theme, setTheme } = useTheme();
  const navigate = useNavigate();

  const [displayName, setDisplayName] = useState(user?.displayName ?? "");
  const [avatarUrl, setAvatarUrl] = useState(user?.avatarUrl ?? "");
  const [saving, setSaving] = useState(false);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!displayName.trim()) return;
    setSaving(true);
    try {
      await updateProfile({
        displayName: displayName.trim(),
        avatarUrl: avatarUrl.trim() || null,
      });
      toast.success("Profile updated");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not update profile");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="mx-auto max-w-3xl space-y-8">
      <div>
        <h1 className="font-display text-3xl font-extrabold tracking-tight text-foreground">
          Settings & Profile
        </h1>
        <p className="mt-1 text-sm text-muted">
          Manage your MusicManager account, appearance, and playback shortcuts.
        </p>
      </div>

      {/* Profile Form */}
      <form onSubmit={handleSave} className="rounded-2xl border border-border bg-surface p-6 space-y-4">
        <h2 className="font-display text-lg font-bold flex items-center gap-2">
          <UserIcon className="h-5 w-5 text-accent" /> Account Profile
        </h2>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="profile-name" className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-muted">
              Display Name
            </label>
            <Input
              id="profile-name"
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              required
            />
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-muted">
              Email
            </label>
            <Input value={user?.email ?? ""} disabled />
          </div>
        </div>
        <div>
          <label htmlFor="profile-avatar" className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-muted">
            Avatar URL (optional)
          </label>
          <Input
            id="profile-avatar"
            type="url"
            placeholder="https://..."
            value={avatarUrl}
            onChange={(e) => setAvatarUrl(e.target.value)}
          />
        </div>
        <div className="flex justify-end">
          <Button type="submit" disabled={saving}>
            {saving ? "Saving..." : "Save Profile"}
          </Button>
        </div>
      </form>

      {/* Appearance */}
      <div className="rounded-2xl border border-border bg-surface p-6 space-y-4">
        <h2 className="font-display text-lg font-bold text-foreground">Appearance</h2>
        <div className="grid grid-cols-2 gap-3">
          {(
            [
              { id: "dark", label: "Dark Mode (Default)", icon: Moon, desc: "High-contrast studio dark theme" },
              { id: "light", label: "Light Mode", icon: Sun, desc: "Clean daylight readability" },
            ] as const
          ).map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => setTheme(opt.id)}
              className={cn(
                "flex items-start gap-3 rounded-xl border p-4 text-left transition-all",
                theme === opt.id
                  ? "border-accent bg-accent/10"
                  : "border-border bg-surface-elevated hover:bg-surface-hover",
              )}
            >
              <opt.icon className="h-5 w-5 text-accent shrink-0 mt-0.5" />
              <div>
                <p className="text-sm font-bold text-foreground">{opt.label}</p>
                <p className="text-xs text-muted mt-0.5">{opt.desc}</p>
              </div>
            </button>
          ))}
        </div>
      </div>

      {/* Keyboard Shortcuts */}
      <div className="rounded-2xl border border-border bg-surface p-6 space-y-3">
        <h2 className="font-display text-lg font-bold flex items-center gap-2">
          <Keyboard className="h-5 w-5 text-accent" /> Global Player Shortcuts
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-sm">
          {[
            ["Space", "Play / Pause"],
            ["← / →", "Seek -5s / +5s"],
            ["Shift + ← / →", "Previous / Next track"],
            ["M", "Mute / Unmute"],
          ].map(([key, desc]) => (
            <div
              key={key}
              className="flex items-center justify-between rounded-lg bg-surface-elevated px-3 py-2"
            >
              <span className="text-muted">{desc}</span>
              <kbd className="rounded border border-border bg-surface px-2 py-0.5 text-xs font-mono font-semibold text-foreground">
                {key}
              </kbd>
            </div>
          ))}
        </div>
      </div>

      {/* Sign Out */}
      <div className="flex justify-end">
        <Button
          variant="danger"
          onClick={() => void logout().then(() => navigate("/login"))}
        >
          <LogOut className="h-4 w-4" /> Sign out of MusicManager
        </Button>
      </div>
    </div>
  );
}
