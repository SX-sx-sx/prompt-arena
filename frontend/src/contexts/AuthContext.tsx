"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from "react";
import type { Session, User as SupabaseUser } from "@supabase/supabase-js";
import { supabase, isSupabaseConfigured } from "@/lib/supabase";

const API_BASE =
  process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";
const LOCAL_TOKEN_KEY = "promptarena_token";

/** User shape that works for both Supabase and local auth (profile uses user.id). */
export interface AuthUser {
  id: string;
  email?: string | null;
  username?: string | null;
  avatar_url?: string | null;
}

interface AuthState {
  user: AuthUser | null;
  session: Session | null;
  loading: boolean;
  configured: boolean;
  /** true when using backend local auth (no Supabase). */
  isLocalAuth: boolean;
}

interface AuthActions {
  signIn: (email: string, password: string) => Promise<{ error: Error | null }>;
  signUp: (
    email: string,
    password: string,
    username: string
  ) => Promise<{ error: Error | null }>;
  signOut: () => Promise<void>;
  /** Refetch current user (e.g. after profile update) so navbar/context stay in sync. */
  refreshUser: () => Promise<void>;
}

const AuthContext = createContext<(AuthState & AuthActions) | null>(null);

function supabaseUserToAuthUser(u: SupabaseUser): AuthUser {
  return {
    id: u.id,
    email: u.email ?? null,
    username: (u.user_metadata?.username as string) ?? null,
  };
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);

  const useSupabase = isSupabaseConfigured();
  const configured = useSupabase || true; // Local auth is always available when backend exists
  const isLocalAuth = !useSupabase;

  // Supabase: listen to auth state
  useEffect(() => {
    if (useSupabase && supabase) {
      const {
        data: { subscription },
      } = supabase.auth.onAuthStateChange((_event, nextSession) => {
        setSession(nextSession);
        setUser(nextSession?.user ? supabaseUserToAuthUser(nextSession.user) : null);
      });

      supabase.auth.getSession().then(({ data: { session: s } }) => {
        setSession(s);
        setUser(s?.user ? supabaseUserToAuthUser(s.user) : null);
        setLoading(false);
      });

      return () => subscription.unsubscribe();
    }
    return undefined;
  }, [useSupabase]);

  // Local auth: restore session from token
  useEffect(() => {
    if (!useSupabase) {
      const token =
        typeof window !== "undefined" ? localStorage.getItem(LOCAL_TOKEN_KEY) : null;
      if (!token) {
        setLoading(false);
        return;
      }
      fetch(`${API_BASE}/api/auth/me`, {
        headers: { Authorization: `Bearer ${token}` },
      })
        .then((res) => {
          if (!res.ok) {
            localStorage.removeItem(LOCAL_TOKEN_KEY);
            setUser(null);
            return;
          }
          return res.json();
        })
        .then((data: AuthUser) => {
          if (data?.id) setUser(data);
        })
        .catch(() => {
          localStorage.removeItem(LOCAL_TOKEN_KEY);
          setUser(null);
        })
        .finally(() => setLoading(false));
    }
  }, [useSupabase]);

  const signIn = useCallback(
    async (email: string, password: string) => {
      if (useSupabase && supabase) {
        const { error } = await supabase.auth.signInWithPassword({
          email,
          password,
        });
        return { error: error ? new Error(error.message) : null };
      }
      try {
        const res = await fetch(`${API_BASE}/api/auth/login`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ email, password }),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          return {
            error: new Error(
              (data.detail as string) || "Invalid email or password."
            ),
          };
        }
        const token = data.access_token;
        const u = data.user;
        if (token && u?.id) {
          localStorage.setItem(LOCAL_TOKEN_KEY, token);
          setUser({ id: u.id, email: u.email ?? null, username: u.username ?? null, avatar_url: u.avatar_url ?? null });
        }
        return { error: null };
      } catch (e) {
        return { error: e instanceof Error ? e : new Error("Sign in failed.") };
      }
    },
    [useSupabase]
  );

  const signUp = useCallback(
    async (email: string, password: string, username: string) => {
      if (useSupabase && supabase) {
        const { error } = await supabase.auth.signUp({
          email,
          password,
          options: { data: { username } },
        });
        return { error: error ? new Error(error.message) : null };
      }
      try {
        const res = await fetch(`${API_BASE}/api/auth/signup`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ email, password, username: username.trim() }),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          return {
            error: new Error(
              (data.detail as string) || "Sign up failed."
            ),
          };
        }
        const token = data.access_token;
        const u = data.user;
        if (token && u?.id) {
          localStorage.setItem(LOCAL_TOKEN_KEY, token);
          setUser({ id: u.id, email: u.email ?? null, username: u.username ?? null, avatar_url: u.avatar_url ?? null });
        }
        return { error: null };
      } catch (e) {
        return { error: e instanceof Error ? e : new Error("Sign up failed.") };
      }
    },
    [useSupabase]
  );

  const signOut = useCallback(async () => {
    if (useSupabase && supabase) {
      await supabase.auth.signOut();
      return;
    }
    localStorage.removeItem(LOCAL_TOKEN_KEY);
    setUser(null);
    setSession(null);
  }, [useSupabase]);

  const refreshUser = useCallback(async () => {
    if (useSupabase && supabase) {
      const { data: { session: s } } = await supabase.auth.getSession();
      setSession(s);
      setUser(s?.user ? supabaseUserToAuthUser(s.user) : null);
      return;
    }
    const token = typeof window !== "undefined" ? localStorage.getItem(LOCAL_TOKEN_KEY) : null;
    if (!token) return;
    try {
      const res = await fetch(`${API_BASE}/api/auth/me`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) return;
      const data = (await res.json()) as AuthUser;
      if (data?.id) setUser(data);
    } catch {
      // ignore
    }
  }, [useSupabase]);

  const value: AuthState & AuthActions = {
    user,
    session,
    loading,
    configured,
    isLocalAuth,
    signIn,
    signUp,
    signOut,
    refreshUser,
  };

  return (
    <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (ctx === null) {
    throw new Error("useAuth must be used within AuthProvider");
  }
  return ctx;
}
