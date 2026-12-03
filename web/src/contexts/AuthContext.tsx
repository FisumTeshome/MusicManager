import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import type { LoginInput, RegisterInput, UpdateProfileInput, User } from "@music-manager/shared";
import {
  api,
  setApiAccessToken,
  setApiRefreshHandler,
  setApiSlowRequestHandler,
} from "../lib/api";

interface AuthContextValue {
  user: User | null;
  isLoading: boolean;
  isServerWaking: boolean;
  isOffline: boolean;
  login: (input: LoginInput) => Promise<void>;
  register: (input: RegisterInput) => Promise<void>;
  logout: () => Promise<void>;
  updateProfile: (input: UpdateProfileInput) => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isServerWaking, setIsServerWaking] = useState(false);
  const [isOffline, setIsOffline] = useState(
    typeof navigator !== "undefined" ? !navigator.onLine : false,
  );
  const refreshInFlight = useRef<Promise<boolean> | null>(null);

  const tryRefresh = useCallback(async (): Promise<boolean> => {
    if (refreshInFlight.current) return refreshInFlight.current;
    const promise = (async () => {
      try {
        const session = await api.auth.refresh();
        setApiAccessToken(session.accessToken);
        setUser(session.user);
        return true;
      } catch {
        setApiAccessToken(null);
        setUser(null);
        return false;
      } finally {
        refreshInFlight.current = null;
      }
    })();
    refreshInFlight.current = promise;
    return promise;
  }, []);

  useEffect(() => {
    setApiRefreshHandler(tryRefresh);
    setApiSlowRequestHandler(setIsServerWaking);

    const onOnline = () => setIsOffline(false);
    const onOffline = () => setIsOffline(true);
    window.addEventListener("online", onOnline);
    window.addEventListener("offline", onOffline);

    void tryRefresh().finally(() => setIsLoading(false));

    return () => {
      setApiRefreshHandler(null);
      setApiSlowRequestHandler(null);
      window.removeEventListener("online", onOnline);
      window.removeEventListener("offline", onOffline);
    };
  }, [tryRefresh]);

  const login = useCallback(async (input: LoginInput) => {
    const session = await api.auth.login(input);
    setApiAccessToken(session.accessToken);
    setUser(session.user);
  }, []);

  const register = useCallback(async (input: RegisterInput) => {
    const session = await api.auth.register(input);
    setApiAccessToken(session.accessToken);
    setUser(session.user);
  }, []);

  const logout = useCallback(async () => {
    try {
      await api.auth.logout();
    } catch {
      // Ignore logout network failures
    } finally {
      setApiAccessToken(null);
      setUser(null);
    }
  }, []);

  const updateProfile = useCallback(async (input: UpdateProfileInput) => {
    const res = await api.auth.updateProfile(input);
    setUser(res.user);
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        isLoading,
        isServerWaking,
        isOffline,
        login,
        register,
        logout,
        updateProfile,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
}
