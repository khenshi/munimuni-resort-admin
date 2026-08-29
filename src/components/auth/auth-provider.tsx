"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { clearAccessToken, setUnauthorizedHandler } from "@/lib/api";
import {
  changePassword as changePasswordRequest,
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
  login: (credentials: LoginCredentials) => Promise<CurrentUser>;
  changePassword: (input: ChangePasswordInput) => Promise<void>;
  updateOwnProfile: (input: UpdateOwnProfileInput) => Promise<CurrentUser>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<AuthStatus>("bootstrapping");
  const [user, setUser] = useState<CurrentUser | null>(null);

  const clearSession = useCallback(() => {
    clearAccessToken();
    setUser(null);
    setStatus("signed-out");
  }, []);

  const restoreSession = useCallback(async (): Promise<boolean> => {
    try {
      const response = await refreshSession();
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
    () => ({ status, user, login, changePassword, updateOwnProfile, logout }),
    [status, user, login, changePassword, updateOwnProfile, logout],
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
