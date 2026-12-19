import { createContext, useContext, useMemo, useState } from "react";
import type { ReactNode } from "react";
import type { User } from "../types";
import { useLibrary } from "./LibraryContext";
interface AuthValue {
  user: User | null;
  login: (identifier: string, password: string) => Promise<User>;
  register: (input: {
    name: string;
    email: string;
    phone: string;
    group: string;
    password: string;
  }) => Promise<User>;
  logout: () => void;
}
const AuthContext = createContext<AuthValue | null>(null);
export function AuthProvider({ children }: { children: ReactNode }) {
  const { authenticate, registerStudent } = useLibrary();
  const [user, setUser] = useState<User | null>(() => {
    try {
      return JSON.parse(localStorage.getItem("library_user") || "null");
    } catch {
      return null;
    }
  });
  const login = async (identifier: string, password: string) => {
    if (import.meta.env.VITE_USE_MOCKS !== "false") {
      const next = await authenticate(identifier, password);
      localStorage.setItem("library_token", "demo-token");
      localStorage.setItem("library_user", JSON.stringify(next));
      setUser(next);
      return next;
    }
    const { data } = await (
      await import("../api/client")
    ).api.post("/auth/login", { email: identifier, password });
    localStorage.setItem("library_token", data.token);
    localStorage.setItem("library_user", JSON.stringify(data.user));
    setUser(data.user);
    return data.user;
  };
  const register = async (input: {
    name: string;
    email: string;
    phone: string;
    group: string;
    password: string;
  }) => {
    if (import.meta.env.VITE_USE_MOCKS === "false") {
      const { data } = await (
        await import("../api/client")
      ).api.post("/auth/register", input);
      localStorage.setItem("library_token", data.token);
      localStorage.setItem("library_user", JSON.stringify(data.user));
      setUser(data.user);
      return data.user;
    }
    const next = await registerStudent(input);
    localStorage.setItem("library_token", "demo-token");
    localStorage.setItem("library_user", JSON.stringify(next));
    setUser(next);
    return next;
  };
  const logout = () => {
    localStorage.removeItem("library_token");
    localStorage.removeItem("library_user");
    setUser(null);
  };
  const value = useMemo(() => ({ user, login, register, logout }), [user]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
export function useAuth() {
  const v = useContext(AuthContext);
  if (!v) throw new Error("useAuth must be used inside AuthProvider");
  return v;
}
