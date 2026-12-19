import { Navigate, Outlet } from "react-router-dom";
import { useAuth } from "../store/AuthContext";
export function RequireAuth() {
  const { user } = useAuth();
  return user ? <Outlet /> : <Navigate to="/login" replace />;
}
export function RequireAdmin() {
  const { user } = useAuth();
  return !user ? (
    <Navigate to="/login" replace />
  ) : user.role === "ADMIN" ? (
    <Outlet />
  ) : (
    <Navigate to="/403" replace />
  );
}
export function GuestOnly() {
  const { user } = useAuth();
  return user ? (
    <Navigate to={user.role === "ADMIN" ? "/admin" : "/profile"} replace />
  ) : (
    <Outlet />
  );
}
