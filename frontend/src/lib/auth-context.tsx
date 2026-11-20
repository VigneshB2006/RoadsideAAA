"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import axios from "axios";
import { api } from "./api";
import type { UserRole } from "@/types";

export type AuthUser = {
  id: string;
  name: string;
  email: string;
  phone: string;
  role: UserRole;
  status?: string;
};

type AuthContextType = {
  user: AuthUser | null;
  token: string | null;
  isLoading: boolean;
  login: (credentials: { email: string; password: string }) => Promise<AuthUser>;
  register: (data: { name: string; email: string; password: string; phone: string; role: UserRole }) => Promise<AuthUser>;
  logout: () => void;
};

const AuthContext = React.createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = React.useState<AuthUser | null>(null);
  const [token, setToken] = React.useState<string | null>(null);
  const [isLoading, setIsLoading] = React.useState<boolean>(true);
  const router = useRouter();

  React.useEffect(() => {
    async function loadSession() {
      try {
        const storedToken = localStorage.getItem("roadside_token");
        const storedUser = localStorage.getItem("roadside_user");

        if (storedToken && storedUser) {
          setToken(storedToken);
          setUser(JSON.parse(storedUser));

          try {
            const { data } = await api.get("/auth/profile");
            if (data.success && data.user) {
              setUser(data.user);
              localStorage.setItem("roadside_user", JSON.stringify(data.user));
            }
          } catch (err) {
            if (axios.isAxiosError(err) && err.response?.status === 401) {
              localStorage.removeItem("roadside_token");
              localStorage.removeItem("roadside_user");
              localStorage.removeItem("roadside_refresh_token");
              setToken(null);
              setUser(null);
            }
          }
        }
      } catch (err) {
        console.error("Failed to parse stored session", err);
      } finally {
        setIsLoading(false);
      }
    }

    loadSession();
  }, []);

  const handleLogin = async (credentials: { email: string; password: string }): Promise<AuthUser> => {
    const { data } = await api.post("/auth/login", credentials);
    if (!data.success || !data.accessToken || !data.user) {
      throw new Error(data.message || "Invalid response from server");
    }

    localStorage.setItem("roadside_token", data.accessToken);
    localStorage.setItem("roadside_user", JSON.stringify(data.user));
    if (data.refreshToken) {
      localStorage.setItem("roadside_refresh_token", data.refreshToken);
    }

    setToken(data.accessToken);
    setUser(data.user);
    return data.user;
  };

  const handleRegister = async (registrationData: { name: string; email: string; password: string; phone: string; role: UserRole }): Promise<AuthUser> => {
    const { data } = await api.post("/auth/register", registrationData);
    if (!data.success || !data.user) {
      throw new Error(data.message || "Registration failed");
    }

    if (data.accessToken) {
      localStorage.setItem("roadside_token", data.accessToken);
      localStorage.setItem("roadside_user", JSON.stringify(data.user));
      if (data.refreshToken) {
        localStorage.setItem("roadside_refresh_token", data.refreshToken);
      }
      setToken(data.accessToken);
      setUser(data.user);
    }

    return data.user;
  };

  const handleLogout = () => {
    const refreshToken = localStorage.getItem("roadside_refresh_token");
    if (refreshToken) {
      api.post("/auth/logout", { refreshToken }).catch(() => {});
    }

    localStorage.removeItem("roadside_token");
    localStorage.removeItem("roadside_user");
    localStorage.removeItem("roadside_refresh_token");
    setToken(null);
    setUser(null);
    router.push("/auth");
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        isLoading,
        login: handleLogin,
        register: handleRegister,
        logout: handleLogout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = React.useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
}
