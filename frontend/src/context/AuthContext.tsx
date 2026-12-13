import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import { apiClient, isDemoModeEnabled, setDemoModeEnabled } from "../api/client";
import type { ThemeMode } from "../design-system/tokens";
import type { User } from "../types/domain";

const TOKEN_KEY = "ticket00_jwt";
const USER_KEY = "ticket00_user";
const THEME_KEY = "ticket00_theme";

interface AuthContextValue {
  user: User | null;
  token: string | null;
  isAuthenticated: boolean;
  isAdmin: boolean;
  demoMode: boolean;
  theme: ThemeMode;
  login: (email: string, password: string) => Promise<User>;
  register: (name: string, email: string, password: string) => Promise<User>;
  logout: () => void;
  setDemoMode: (enabled: boolean) => void;
  toggleTheme: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [token, setToken] = useState<string | null>(() => localStorage.getItem(TOKEN_KEY));
  const [user, setUser] = useState<User | null>(() => {
    try {
      const raw = localStorage.getItem(USER_KEY);
      return raw ? (JSON.parse(raw) as User) : null;
    } catch {
      return null;
    }
  });
  const [demoMode, setDemoState] = useState<boolean>(() => isDemoModeEnabled());
  const [theme, setTheme] = useState<ThemeMode>(() => {
    const saved = localStorage.getItem(THEME_KEY);
    return saved === "void" ? "void" : "paper";
  });

  useEffect(() => {
    document.documentElement.setAttribute("data-theme", theme);
    localStorage.setItem(THEME_KEY, theme);
  }, [theme]);

  const setDemoMode = useCallback((enabled: boolean) => {
    setDemoModeEnabled(enabled);
    setDemoState(enabled);
  }, []);

  const toggleTheme = useCallback(() => {
    setTheme((prev) => (prev === "paper" ? "void" : "paper"));
  }, []);

  const persistSession = useCallback((nextToken: string, nextUser: User) => {
    localStorage.setItem(TOKEN_KEY, nextToken);
    localStorage.setItem(USER_KEY, JSON.stringify(nextUser));
    setToken(nextToken);
    setUser(nextUser);
  }, []);

  const login = useCallback(
    async (email: string, password: string) => {
      const res = await apiClient.login({ email, password });
      persistSession(res.token, res.user);
      return res.user;
    },
    [persistSession],
  );

  const register = useCallback(
    async (name: string, email: string, password: string) => {
      const res = await apiClient.register({ name, email, password });
      // Auto-login immediately after registration so the user enters seamlessly
      const loginRes = await apiClient.login({ email, password });
      persistSession(loginRes.token, loginRes.user);
      return res.user;
    },
    [persistSession],
  );

  const logout = useCallback(() => {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(USER_KEY);
    setToken(null);
    setUser(null);
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        isAuthenticated: Boolean(token && user),
        isAdmin: user?.role === "admin",
        demoMode,
        theme,
        login,
        register,
        logout,
        setDemoMode,
        toggleTheme,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
}
