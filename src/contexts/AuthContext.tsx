import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";
import { shouldApplyProfileRefresh } from "@/lib/account/profile-refresh-guard";
import { supabase } from "@/integrations/supabase/client";
import { useTheme } from "@/contexts/ThemeContext";
import type { User } from "@supabase/supabase-js";

export type UserProfileRow = {
  full_name: string | null;
  plan: string | null;
  email: string | null;
  avatar_url: string | null;
  preferred_theme: string | null;
  preferred_language: string | null;
  subscription_status: string | null;
  current_period_end: string | null;
  stripe_subscription_id: string | null;
};

interface AuthContextValue {
  user: User | null;
  loading: boolean;
  profile: UserProfileRow | null;
  refreshProfile: () => Promise<void>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

function clearOAuthHash() {
  if (
    window.location.hash &&
    (window.location.hash.includes("access_token") ||
      window.location.hash.includes("error"))
  ) {
    window.history.replaceState({}, document.title, window.location.pathname);
  }
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<AuthContextValue["profile"]>(null);
  const [loading, setLoading] = useState(true);
  const { setThemeFromProfile } = useTheme();
  const profileGenerationRef = useRef(0);
  const userIdRef = useRef<string | null>(null);

  const bumpProfileGeneration = () => {
    profileGenerationRef.current += 1;
  };

  const applyUser = useCallback((next: User | null) => {
    const nextId = next?.id ?? null;
    if (userIdRef.current !== nextId) {
      bumpProfileGeneration();
      userIdRef.current = nextId;
      setProfile(null);
    }
    setUser(next);
  }, []);

  useEffect(() => {
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === "SIGNED_OUT") {
        bumpProfileGeneration();
        userIdRef.current = null;
        setUser(null);
        setProfile(null);
        setLoading(false);
        return;
      }

      if (
        event === "SIGNED_IN" ||
        event === "TOKEN_REFRESHED" ||
        event === "INITIAL_SESSION"
      ) {
        applyUser(session?.user ?? null);
        setLoading(false);
      }

      clearOAuthHash();
    });

    supabase.auth.getSession().then(({ data: { session } }) => {
      applyUser(session?.user ?? null);
      setLoading(false);
      clearOAuthHash();
    });

    return () => subscription.unsubscribe();
  }, [applyUser]);

  const refreshProfile = useCallback(async () => {
    const userId = userIdRef.current;
    if (!userId) {
      setProfile(null);
      return;
    }
    const generation = ++profileGenerationRef.current;
    const { data, error } = await supabase
      .from("profiles")
      .select(
        "full_name, plan, email, avatar_url, preferred_theme, preferred_language, subscription_status, current_period_end, stripe_subscription_id",
      )
      .eq("id", userId)
      .single();

    if (
      !shouldApplyProfileRefresh({
        requestGeneration: generation,
        currentGeneration: profileGenerationRef.current,
        requestedUserId: userId,
        activeUserId: userIdRef.current,
      })
    ) {
      return;
    }
    if (error) {
      return;
    }
    setProfile(data);
    if (data?.preferred_theme) {
      setThemeFromProfile(data.preferred_theme);
    }
  }, [setThemeFromProfile]);

  useEffect(() => {
    void refreshProfile();
  }, [user?.id, refreshProfile]);

  const signOut = async () => {
    bumpProfileGeneration();
    userIdRef.current = null;
    setProfile(null);
    setUser(null);
    await supabase.auth.signOut();
  };

  return (
    <AuthContext.Provider value={{ user, loading, profile, refreshProfile, signOut }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
}