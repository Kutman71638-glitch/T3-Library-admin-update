import { NavLink, Outlet, Link } from "react-router-dom";
import { useAuth } from "../store/AuthContext";
import { useLibrary } from "../store/LibraryContext";
import {
  BookOpen,
  LayoutDashboard,
  LibraryBig,
  Users,
  Tags,
  ArrowLeftRight,
  UserRound,
  LogOut,
  Home,
  ScanLine,
  Wallet,
} from "lucide-react";
export default function Shell() {
  const { user, logout } = useAuth();
  const { serverError } = useLibrary();
  const admin = user?.role === "ADMIN";
  return (
    <div className="app-shell">
      <aside className="sidebar">
        <Link to="/" className="brand">
          <span className="brand-icon">
            <BookOpen />
          </span>
          <span>
             <b>Библиотека8</b>
          </span>
        </Link>
        <div className="nav-label">МЕНЮ</div>
        <nav>
          {!admin && (
            <>
              <NavLink to="/">
                <Home />
                Главная
              </NavLink>
              <NavLink to="/books">
                <LibraryBig />
                Каталог
              </NavLink>
            </>
          )}
          {user && (
            <>
              {admin ? (
                <>
                  <NavLink to="/admin">
                    <LayoutDashboard />
                    Дашборд
                  </NavLink>
                  <NavLink to="/admin/books">
                    <LibraryBig />
                    Книги
                  </NavLink>
                  <NavLink to="/admin/categories">
                    <Tags />
                    Категории
                  </NavLink>
                  <NavLink to="/admin/students">
                    <Users />
                    Студенты
                  </NavLink>
                  <NavLink to="/admin/loans">
                    <ArrowLeftRight />
                    Выдача и возврат
                  </NavLink>
                  <NavLink to="/admin/debts">
                    <Wallet />
                    Задолженности
                  </NavLink>
                </>
              ) : (
                <>
                  <NavLink to="/profile">
                    <UserRound />
                    Мои книги
                  </NavLink>
                  <NavLink to="/scan">
                    <ScanLine />
                    QR-сканер
                  </NavLink>
                </>
              )}
            </>
          )}
        </nav>
        <div className="sidebar-bottom">
          {user ? (
            <button onClick={logout}>
              <LogOut />
              Выйти
            </button>
          ) : (
            <Link to="/login">Войти в аккаунт</Link>
          )}
        </div>
      </aside>
      <main className="main">
        <header className="topbar">
          <div className="mobile-brand">Т3 Библиотека</div>
          <div className="top-user">
            {user ? (
              <>
                <span className="avatar">{user.name[0]}</span>
                <span>
                  {user.name}
                  <small>
                    {user.role === "ADMIN" ? "Администратор" : "Студент"}
                  </small>
                </span>
              </>
            ) : (
              <Link to="/login">Войти</Link>
            )}
          </div>
        </header>
        <div className="content">
          {serverError && <div className="alert">{serverError}</div>}
          <Outlet />
        </div>
        <footer>© 2026 Т3 Библиотека · Library Management System</footer>
      </main>
    </div>
  );
}
