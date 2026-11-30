"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import axios from "axios";
import { api } from "./api";
import type { UserRole } from "@/types";

export type AuthUser = {
  id: string;
  name: string;
  email?: string | null;
  phone: string;
  role: UserRole;
  status?: string;
};

function isUserRole(role: unknown): role is UserRole {
  return role === "customer" || role === "mechanic" || role === "admin";
}

function clearStoredSession() {
  localStorage.removeItem("roadside_token");
  localStorage.removeItem("roadside_user");
  localStorage.removeItem("roadside_refresh_token");
}

type AuthContextType = {
  user: AuthUser | null;
  token: string | null;
  isLoading: boolean;
  login: (credentials: { email?: string; phone?: string; password: string }) => Promise<AuthUser>;
  register: (data: { name: string; password: string; role: UserRole; verificationToken: string }) => Promise<AuthUser>;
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
        if (storedToken) {
          setToken(storedToken);
          const { data } = await api.get("/auth/profile");
          const verifiedUser = data.user as AuthUser | undefined;
          if (!data.success || !verifiedUser || !isUserRole(verifiedUser.role)) {
            throw new Error("The server returned an invalid account role.");
          }

          setUser(verifiedUser);
          localStorage.setItem("roadside_user", JSON.stringify(verifiedUser));
        } else {
          clearStoredSession();
          setToken(null);
          setUser(null);
        }
      } catch (error) {
        setUser(null);
        const status = axios.isAxiosError(error) ? error.response?.status : undefined;
        if (status === 401 || status === 403 || status === undefined) {
          clearStoredSession();
          setToken(null);
        } else {
          console.error("Could not verify the saved session. Dashboard access is blocked until authentication succeeds.");
        }
      } finally {
        setIsLoading(false);
      }
    }

    loadSession();
  }, []);

  const handleLogin = async (credentials: { email?: string; phone?: string; password: string }): Promise<AuthUser> => {
    const { data } = await api.post("/auth/login", credentials);
    const authenticatedUser = data.user as AuthUser | undefined;
    if (!data.success || !data.accessToken || !authenticatedUser || !isUserRole(authenticatedUser.role)) {
      throw new Error(data.message || "Invalid response from server");
    }

    localStorage.setItem("roadside_token", data.accessToken);
    localStorage.setItem("roadside_user", JSON.stringify(authenticatedUser));
    if (data.refreshToken) {
      localStorage.setItem("roadside_refresh_token", data.refreshToken);
    }

    setToken(data.accessToken);
    setUser(authenticatedUser);
    return authenticatedUser;
  };

  const handleRegister = async (registrationData: { name: string; password: string; role: UserRole; verificationToken: string }): Promise<AuthUser> => {
    const { data } = await api.post("/auth/register", registrationData);
    const authenticatedUser = data.user as AuthUser | undefined;
    if (!data.success || !authenticatedUser || !isUserRole(authenticatedUser.role)) {
      throw new Error(data.message || "Registration failed");
    }

    if (data.accessToken) {
      localStorage.setItem("roadside_token", data.accessToken);
      localStorage.setItem("roadside_user", JSON.stringify(authenticatedUser));
      if (data.refreshToken) {
        localStorage.setItem("roadside_refresh_token", data.refreshToken);
      }
      setToken(data.accessToken);
      setUser(authenticatedUser);
    }

    return authenticatedUser;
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
