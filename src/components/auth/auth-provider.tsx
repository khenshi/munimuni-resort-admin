"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { setUnauthorizedHandler } from "@/lib/api";
import {
  changePassword as changePasswordRequest,
  invalidateAuthSession,
  login as loginRequest,
  logout as logoutRequest,
  refreshSession,
  updateOwnProfile as updateOwnProfileRequest,
} from "@/lib/auth/auth-api";
import type {
  ChangePasswordInput,
  CurrentUser,
  LoginCredentials,
  UpdateOwnProfileInput,
} from "@/lib/auth/types";

type AuthStatus = "bootstrapping" | "authenticated" | "signed-out";

interface AuthContextValue {
  status: AuthStatus;
  user: CurrentUser | null;
  clearSession: () => void;
  login: (credentials: LoginCredentials) => Promise<CurrentUser>;
  changePassword: (input: ChangePasswordInput) => Promise<void>;
  updateOwnProfile: (input: UpdateOwnProfileInput) => Promise<CurrentUser>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<AuthStatus>("bootstrapping");
  const [user, setUser] = useState<CurrentUser | null>(null);
  const sessionGeneration = useRef(0);

  const clearSession = useCallback(() => {
    sessionGeneration.current += 1;
    invalidateAuthSession();
    setUser(null);
    setStatus("signed-out");
  }, []);

  const restoreSession = useCallback(async (): Promise<boolean> => {
    const generation = sessionGeneration.current;
    try {
      const response = await refreshSession();
      if (generation !== sessionGeneration.current) return false;
      if (!response) {
        clearSession();
        return false;
      }

      setUser(response.user);
      setStatus("authenticated");
      return true;
    } catch {
      clearSession();
      return false;
    }
  }, [clearSession]);

  useEffect(() => {
    void restoreSession();
  }, [restoreSession]);

  useEffect(() => {
    setUnauthorizedHandler(restoreSession);
    return () => setUnauthorizedHandler(null);
  }, [restoreSession]);

  const login = useCallback(async (credentials: LoginCredentials) => {
    const response = await loginRequest(credentials);
    setUser(response.user);
    setStatus("authenticated");
    return response.user;
  }, []);

  const logout = useCallback(async () => {
    try {
      await logoutRequest();
    } finally {
      clearSession();
    }
  }, [clearSession]);

  const changePassword = useCallback(
    async (input: ChangePasswordInput) => {
      await changePasswordRequest(input);
      clearSession();
    },
    [clearSession],
  );

  const updateOwnProfile = useCallback(async (input: UpdateOwnProfileInput) => {
    const updated = await updateOwnProfileRequest(input);
    setUser(updated);
    return updated;
  }, []);

  const value = useMemo(
    () => ({
      status,
      user,
      clearSession,
      login,
      changePassword,
      updateOwnProfile,
      logout,
    }),
    [
      status,
      user,
      clearSession,
      login,
      changePassword,
      updateOwnProfile,
      logout,
    ],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used within AuthProvider");
  }
  return context;
}
