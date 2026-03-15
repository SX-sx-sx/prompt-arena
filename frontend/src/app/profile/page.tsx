"use client";

import { useState, useEffect, useMemo } from "react";
import Link from "next/link";
import Image from "next/image";
import { motion } from "framer-motion";
import { useAuth } from "@/contexts/AuthContext";
import { api, getApiErrorMessage, uploadAvatar } from "@/lib/api";

interface Profile {
  user_id: string;
  username: string;
  avatar_url: string | null;
  level: number;
  title: string;
  total_xp: number;
  xp_to_next_level: number;
  xp_into_current_level?: number;
  skills: Record<string, number>;
  achievements: {
    type: string;
    name: string;
    description: string;
    icon: string;
    category: string;
    unlocked: boolean;
    unlocked_at: string | null;
  }[];
  recent_games: { game: string; score: number; xp_earned: number; played_at: string }[];
}

function formatDate(s: string | null | undefined): string {
  if (s == null || s === "") return "—";
  const d = new Date(s);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleDateString();
}

function badgeEmoji(icon: string): string {
  const map: Record<string, string> = {
    rocket: "🚀", fire: "🔥", trophy: "🏆", crown: "👑",
    star: "⭐", zap: "⚡", gem: "💎", target: "🎯",
    bullseye: "🎯", pencil: "✏️", shield: "🛡️", bug: "🐛",
    palette: "🎨", lock: "🔒", flame: "🔥", lightning: "⚡",
    infinity: "♾️", compass: "🧭", map: "🗺️", globe: "🌍",
    timer: "⏱️", bolt: "⚡", medal: "🏅", cpu: "🤖",
    moon: "🌙", sunrise: "🌅",
  };
  return map[icon] ?? "🏆";
}

export default function ProfilePage() {
  const { user, loading: authLoading, refreshUser } = useAuth();
  const [profile, setProfile] = useState<Profile | null>(null);
  const [profileLoading, setProfileLoading] = useState(true);
  const [editingName, setEditingName] = useState(false);
  const [editNameValue, setEditNameValue] = useState("");
  const [nameSaveError, setNameSaveError] = useState<string | null>(null);
  const [editingPhoto, setEditingPhoto] = useState(false);
  const [photoSaveError, setPhotoSaveError] = useState<string | null>(null);
  const [photoMode, setPhotoMode] = useState<"upload" | "pick">("pick");
  const [avatarPickerKey, setAvatarPickerKey] = useState(0);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!user?.id) {
      setProfileLoading(false);
      return;
    }
    let cancelled = false;
    api
      .get<Profile>(`/api/user/${user.id}/profile`)
      .then((data) => {
        if (!cancelled) setProfile(data);
      })
      .catch(() => {
        if (!cancelled) setProfile(null);
      })
      .finally(() => {
        if (!cancelled) setProfileLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [user?.id]);

  const saveName = async () => {
    if (!user?.id || saving) return;
    const name = editNameValue.trim();
    if (!name) {
      setNameSaveError("Name cannot be empty");
      return;
    }
    setNameSaveError(null);
    setSaving(true);
    try {
      const updated = await api.patch<Profile>(`/api/user/${user.id}/profile`, { username: name });
      setProfile(updated);
      setEditingName(false);
      await refreshUser();
    } catch (e) {
      setNameSaveError(getApiErrorMessage(e));
    } finally {
      setSaving(false);
    }
  };

  const setAvatarByUrl = async (url: string | null) => {
    if (!user?.id || saving) return;
    setPhotoSaveError(null);
    setSaving(true);
    try {
      const updated = await api.patch<Profile>(`/api/user/${user.id}/profile`, {
        avatar_url: url as string | null,
      });
      setProfile(updated);
      setEditingPhoto(false);
      await refreshUser();
    } catch (e) {
      setPhotoSaveError(getApiErrorMessage(e));
    } finally {
      setSaving(false);
    }
  };

  const handleAvatarUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !user?.id || saving) return;
    if (!file.type.startsWith("image/")) {
      setPhotoSaveError("Please choose a JPEG, PNG, or WebP image.");
      return;
    }
    setPhotoSaveError(null);
    setSaving(true);
    e.target.value = "";
    try {
      const updated = await uploadAvatar(file);
      setProfile(updated as Profile);
      setEditingPhoto(false);
      await refreshUser();
    } catch (err) {
      setPhotoSaveError(getApiErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const startEditName = () => {
    setEditNameValue(profile?.username ?? "");
    setNameSaveError(null);
    setEditingName(true);
  };

  const startEditPhoto = () => {
    setPhotoSaveError(null);
    setPhotoMode("pick");
    setAvatarPickerKey((k) => k + 1);
    setEditingPhoto(true);
  };

  const avatarOptions = useMemo(
    () =>
      Array.from(
        { length: 12 },
        (_, i) =>
          `https://api.dicebear.com/7.x/avataaars/png?seed=${encodeURIComponent(`pick-${avatarPickerKey}-${i}-${Math.random().toString(36).slice(2)}`)}`
      ),
    [avatarPickerKey]
  );

  const loading = authLoading || (user && profileLoading);

  if (loading) {
    return (
      <div className="min-h-screen px-4 pt-24 pb-16">
        <div className="mx-auto max-w-2xl text-center text-[var(--color-text-muted)]">
          Loading profile...
        </div>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="min-h-screen px-4 pt-24 pb-16">
        <div className="mx-auto max-w-2xl rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] p-12 text-center">
          <p className="text-[var(--color-text)]">Sign in to see your profile.</p>
          <p className="mt-2 text-sm text-[var(--color-text-muted)]">
            Your level, XP, achievements, and recent games will appear here once you have an account.
          </p>
          <Link
            href="/login"
            className="mt-6 inline-block rounded-lg bg-[var(--color-primary)] px-6 py-3 font-medium text-[var(--color-bg)] transition-all hover:shadow-[0_0_20px_rgba(15,240,252,0.4)]"
          >
            Sign in
          </Link>
        </div>
      </div>
    );
  }

  if (!profile) {
    return (
      <div className="min-h-screen px-4 pt-24 pb-16">
        <div className="mx-auto max-w-2xl rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] p-12 text-center">
          <p className="text-[var(--color-text)]">Your profile is being set up.</p>
          <p className="mt-2 text-sm text-[var(--color-text-muted)]">
            Play games to earn XP and see your stats here. Make sure the backend is connected to the database.
          </p>
          <Link
            href="/games"
            className="mt-6 inline-block rounded-lg bg-[var(--color-primary)] px-6 py-3 font-medium text-[var(--color-bg)] transition-all hover:shadow-[0_0_20px_rgba(15,240,252,0.4)]"
          >
            Play games
          </Link>
        </div>
      </div>
    );
  }

  const xpIntoCurrent = profile.xp_into_current_level ?? profile.total_xp;
  const xpProgress = profile.xp_to_next_level
    ? Math.min(100, (xpIntoCurrent / profile.xp_to_next_level) * 100)
    : 100;

  return (
    <div className="min-h-screen px-4 pt-24 pb-16">
      <div className="mx-auto max-w-2xl">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="flex items-center gap-6"
        >
          <div className="relative shrink-0">
            <div className="h-20 w-20 overflow-hidden rounded-full border-2 border-[var(--color-primary)] bg-[var(--color-surface)]">
              {profile.avatar_url ? (
                <Image
                  key={profile.avatar_url}
                  src={profile.avatar_url}
                  alt=""
                  width={80}
                  height={80}
                  className="h-full w-full object-cover"
                  unoptimized
                />
              ) : null}
            </div>
            {!editingPhoto && (
              <button
                type="button"
                onClick={startEditPhoto}
                className="absolute inset-0 flex items-center justify-center rounded-full bg-black/50 text-xs font-medium text-white opacity-0 transition hover:opacity-100"
                aria-label="Edit profile photo"
              >
                Edit photo
              </button>
            )}
          </div>
          {editingPhoto && (
            <div
              className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
              role="dialog"
              aria-modal="true"
              aria-labelledby="edit-photo-title"
              onClick={() => {
                setEditingPhoto(false);
                setPhotoSaveError(null);
              }}
            >
              <motion.div
                initial={{ opacity: 0, scale: 0.96 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ duration: 0.15 }}
                className="w-72 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] p-3 shadow-[0_0_20px_rgba(15,240,252,0.08)]"
                onClick={(e) => e.stopPropagation()}
              >
                <h2 id="edit-photo-title" className="sr-only">
                  Edit profile photo
                </h2>
                <div className="mb-3 flex gap-1 rounded-lg bg-[var(--color-bg)] p-0.5">
                <button
                  type="button"
                  onClick={() => setPhotoMode("pick")}
                  className={`flex-1 rounded-md px-2 py-1.5 text-sm font-medium transition ${photoMode === "pick" ? "bg-[var(--color-primary)] text-[var(--color-bg)] shadow-[0_0_12px_rgba(15,240,252,0.4)]" : "text-[var(--color-text-muted)] hover:text-[var(--color-text)]"}`}
                >
                  Choose avatar
                </button>
                <button
                  type="button"
                  onClick={() => setPhotoMode("upload")}
                  className={`flex-1 rounded-md px-2 py-1.5 text-sm font-medium transition ${photoMode === "upload" ? "bg-[var(--color-primary)] text-[var(--color-bg)] shadow-[0_0_12px_rgba(15,240,252,0.4)]" : "text-[var(--color-text-muted)] hover:text-[var(--color-text)]"}`}
                >
                  Upload
                </button>
              </div>
              {photoMode === "upload" && (
                <div className="flex flex-col gap-2">
                  <label className="group flex cursor-pointer flex-col items-center justify-center gap-2 rounded-lg border-2 border-dashed border-[var(--color-border)] bg-[var(--color-bg)] py-8 transition hover:border-[var(--color-primary)] hover:bg-[var(--color-surface)] hover:shadow-[0_0_15px_rgba(15,240,252,0.15)]">
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      className="hidden"
                      onChange={handleAvatarUpload}
                      disabled={saving}
                    />
                    {saving ? (
                      <span className="text-sm text-[var(--color-text-muted)]">Uploading…</span>
                    ) : (
                      <>
                        <span className="flex h-10 w-10 items-center justify-center rounded-full bg-[var(--color-primary)]/10 text-[var(--color-primary)] transition group-hover:bg-[var(--color-primary)]/20 group-hover:shadow-[0_0_12px_rgba(15,240,252,0.25)]">
                          <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                            <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                            <polyline points="17 8 12 3 7 8" />
                            <line x1="12" y1="3" x2="12" y2="15" />
                          </svg>
                        </span>
                        <span className="text-center text-sm font-medium text-[var(--color-text)]">Drop an image or click to browse</span>
                        <span className="text-xs text-[var(--color-text-muted)]">JPEG, PNG or WebP · Max 2 MB</span>
                      </>
                    )}
                  </label>
                  {photoSaveError && (
                    <p className="text-xs text-[var(--color-error)]">{photoSaveError}</p>
                  )}
                </div>
              )}
              {photoMode === "pick" && (
                <div className="grid grid-cols-4 gap-2">
                  {avatarOptions.map((url) => (
                    <button
                      key={url}
                      type="button"
                      onClick={() => setAvatarByUrl(url)}
                      disabled={saving}
                      className="overflow-hidden rounded-full border-2 border-[var(--color-border)] transition hover:border-[var(--color-primary)] hover:shadow-[0_0_10px_rgba(15,240,252,0.25)] disabled:opacity-50"
                    >
                      <Image
                        src={url}
                        alt=""
                        width={56}
                        height={56}
                        className="h-full w-full object-cover"
                        unoptimized
                      />
                    </button>
                  ))}
                </div>
              )}
              <button
                type="button"
                onClick={() => {
                  setEditingPhoto(false);
                  setPhotoSaveError(null);
                }}
                className="mt-2 w-full rounded-lg border border-[var(--color-border)] py-1.5 text-sm text-[var(--color-text-muted)] transition hover:bg-[var(--color-surface-hover)] hover:text-[var(--color-text)]"
              >
                Cancel
              </button>
            </motion.div>
            </div>
          )}
          <div className="min-w-0 flex-1">
            {editingName ? (
              <div className="flex flex-wrap items-center gap-2">
                <input
                  type="text"
                  value={editNameValue}
                  onChange={(e) => setEditNameValue(e.target.value)}
                  className="rounded border border-[var(--color-border)] bg-[var(--color-bg)] px-3 py-1.5 font-heading text-xl font-bold text-[var(--color-text)]"
                  autoFocus
                  onKeyDown={(e) => {
                    if (e.key === "Enter") saveName();
                    if (e.key === "Escape") setEditingName(false);
                  }}
                />
                <button
                  type="button"
                  onClick={saveName}
                  disabled={saving}
                  className="rounded bg-[var(--color-primary)] px-3 py-1.5 text-sm font-medium text-[var(--color-bg)] disabled:opacity-50"
                >
                  Save
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setEditingName(false);
                    setNameSaveError(null);
                  }}
                  className="rounded border border-[var(--color-border)] px-3 py-1.5 text-sm text-[var(--color-text)]"
                >
                  Cancel
                </button>
                {nameSaveError && (
                  <p className="w-full text-sm text-[var(--color-error)]">{nameSaveError}</p>
                )}
              </div>
            ) : (
              <div className="flex items-center gap-2">
                <h1 className="font-heading text-2xl font-bold text-[var(--color-text)]">
                  {profile.username}
                </h1>
                <button
                  type="button"
                  onClick={startEditName}
                  className="rounded p-1 text-[var(--color-text-muted)] transition hover:bg-[var(--color-surface)] hover:text-[var(--color-primary)]"
                  aria-label="Edit name"
                >
                  <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                    <path d="M17 3a2.85 2.83 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z" />
                    <path d="m15 5 4 4" />
                  </svg>
                </button>
              </div>
            )}
            <p
              className="text-[var(--color-text-muted)]"
              title="Level titles: 1–5 AI Novice · 6–10 Prompt Apprentice · 11–15 AI Builder · 16–20 AI Engineer · 21+ AI Architect"
            >
              {profile.title} — Level {profile.level}
            </p>
            <div className="mt-2 h-2 w-48 overflow-hidden rounded-full bg-[var(--color-border)]">
              <motion.div
                initial={{ width: 0 }}
                animate={{ width: `${xpProgress}%` }}
                transition={{ duration: 0.8 }}
                className="h-full bg-[var(--color-primary)]"
              />
            </div>
            <p className="mt-1 text-xs text-[var(--color-text-muted)]">
              {xpIntoCurrent} / {profile.xp_to_next_level} XP to Level {profile.level + 1}
            </p>
          </div>
        </motion.div>

        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.2 }}
          className="mt-12 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] p-6"
        >
          <h2 className="font-heading text-lg font-bold text-[var(--color-text)]">
            Skills
          </h2>
          <div className="mt-4 grid grid-cols-2 gap-4">
            {Object.entries(profile.skills).map(([name, value]) => (
              <div key={name}>
                <div className="flex justify-between text-sm">
                  <span className="capitalize text-[var(--color-text-muted)]">
                    {name}
                  </span>
                  <span className="font-mono text-[var(--color-primary)]">
                    {value}
                  </span>
                </div>
                <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-[var(--color-border)]">
                  <div
                    className="h-full bg-[var(--color-primary)]"
                    style={{ width: `${value}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </motion.div>

        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.3 }}
          className="mt-8 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] p-6"
        >
          <div className="flex items-center justify-between">
            <h2 className="font-heading text-lg font-bold text-[var(--color-text)]">
              Achievements
            </h2>
            <span className="text-sm text-[var(--color-text-muted)]">
              {profile.achievements.filter((a) => a.unlocked).length} / {profile.achievements.length} unlocked
            </span>
          </div>
          <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
            {profile.achievements.map((a) => (
              <div
                key={a.type}
                className={`group relative flex flex-col items-center rounded-lg border p-3 text-center transition ${
                  a.unlocked
                    ? "border-[var(--color-primary)]/40 bg-[var(--color-primary)]/5 shadow-[0_0_12px_rgba(15,240,252,0.15)]"
                    : "border-[var(--color-border)] bg-[var(--color-bg)] opacity-50"
                }`}
              >
                <span className={`text-2xl ${a.unlocked ? "" : "grayscale"}`}>
                  {badgeEmoji(a.icon)}
                </span>
                <span
                  className={`mt-1.5 text-xs font-semibold leading-tight ${
                    a.unlocked ? "text-[var(--color-text)]" : "text-[var(--color-text-muted)]"
                  }`}
                >
                  {a.name}
                </span>
                {a.unlocked && (
                  <span className="mt-0.5 text-[10px] text-[var(--color-primary)]">
                    {formatDate(a.unlocked_at)}
                  </span>
                )}
                {!a.unlocked && (
                  <span className="mt-0.5 text-[10px] text-[var(--color-text-muted)]">Locked</span>
                )}
                <div className="pointer-events-none absolute -top-9 left-1/2 z-10 w-48 -translate-x-1/2 rounded-md bg-[var(--color-bg)] px-2.5 py-1.5 text-xs text-[var(--color-text-muted)] opacity-0 shadow-lg ring-1 ring-[var(--color-border)] transition group-hover:opacity-100">
                  {a.description}
                </div>
              </div>
            ))}
          </div>
        </motion.div>

        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.4 }}
          className="mt-8 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] p-6"
        >
          <h2 className="font-heading text-lg font-bold text-[var(--color-text)]">
            Recent Games
          </h2>
          <div className="mt-4 overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-[var(--color-text-muted)]">
                  <th className="pb-2">Game</th>
                  <th className="pb-2 text-right">Score</th>
                  <th className="pb-2 text-right">XP</th>
                  <th className="pb-2 text-right">Date</th>
                </tr>
              </thead>
              <tbody>
                {profile.recent_games.map((g, i) => (
                  <tr key={i} className="border-t border-[var(--color-border)]">
                    <td className="py-2 capitalize text-[var(--color-text)]">
                      {g.game.replace(/-/g, " ")}
                    </td>
                    <td className="py-2 text-right font-mono">{g.score}</td>
                    <td className="py-2 text-right text-[var(--color-success)]">
                      +{g.xp_earned}
                    </td>
                    <td className="py-2 text-right text-[var(--color-text-muted)]">
                      {formatDate(g.played_at)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </motion.div>
      </div>
    </div>
  );
}
