import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import type { LoginInput, RegisterInput, UpdateProfileInput, User } from "@music-manager/shared";
import {
  getStoredRefreshToken,
  mobileApi,
  saveStoredRefreshToken,
  setMobileAccessToken,
  setMobileRefreshHandler,
  setMobileSlowRequestHandler,
} from "../lib/api";

interface AuthContextValue {
  user: User | null;
  isLoading: boolean;
  isServerWaking: boolean;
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
  const refreshInFlight = useRef<Promise<boolean> | null>(null);

  const tryRefresh = useCallback(async (): Promise<boolean> => {
    if (refreshInFlight.current) return refreshInFlight.current;
    const promise = (async () => {
      try {
        const storedRefresh = await getStoredRefreshToken();
        if (!storedRefresh) {
          setMobileAccessToken(null);
          setUser(null);
          return false;
        }
        const session = await mobileApi.auth.refresh(storedRefresh);
        setMobileAccessToken(session.accessToken);
        await saveStoredRefreshToken(session.refreshToken ?? null);
        setUser(session.user);
        return true;
      } catch {
        setMobileAccessToken(null);
        await saveStoredRefreshToken(null);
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
    setMobileRefreshHandler(tryRefresh);
    setMobileSlowRequestHandler(setIsServerWaking);
    void tryRefresh().finally(() => setIsLoading(false));
    return () => {
      setMobileRefreshHandler(null);
      setMobileSlowRequestHandler(null);
    };
  }, [tryRefresh]);

  const login = useCallback(async (input: LoginInput) => {
    const session = await mobileApi.auth.login(input);
    setMobileAccessToken(session.accessToken);
    await saveStoredRefreshToken(session.refreshToken ?? null);
    setUser(session.user);
  }, []);

  const register = useCallback(async (input: RegisterInput) => {
    const session = await mobileApi.auth.register(input);
    setMobileAccessToken(session.accessToken);
    await saveStoredRefreshToken(session.refreshToken ?? null);
    setUser(session.user);
  }, []);

  const logout = useCallback(async () => {
    try {
      const storedRefresh = await getStoredRefreshToken();
      await mobileApi.auth.logout(storedRefresh ?? undefined);
    } catch {
      // ignore
    } finally {
      setMobileAccessToken(null);
      await saveStoredRefreshToken(null);
      setUser(null);
    }
  }, []);

  const updateProfile = useCallback(async (input: UpdateProfileInput) => {
    const res = await mobileApi.auth.updateProfile(input);
    setUser(res.user);
  }, []);

  return (
    <AuthContext.Provider
      value={{ user, isLoading, isServerWaking, login, register, logout, updateProfile }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside AuthProvider");
  return ctx;
}
