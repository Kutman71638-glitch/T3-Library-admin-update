import type { ReactNode } from "react";
import { Link } from "react-router-dom";
export function Button({
  children,
  onClick,
  kind = "primary",
  type = "button",
  disabled = false,
}: {
  children: ReactNode;
  onClick?: () => void;
  kind?: "primary" | "ghost" | "danger";
  type?: "button" | "submit";
  disabled?: boolean;
}) {
  return (
    <button
      type={type}
      onClick={onClick}
      className={`btn ${kind}`}
      disabled={disabled}
    >
      {children}
    </button>
  );
}
export function PageTitle({ title, sub }: { title: string; sub?: string }) {
  return (
    <div className="page-title">
      <div>
        <h1>{title}</h1>
        {sub && <p>{sub}</p>}
      </div>
    </div>
  );
}
export function Empty({ text }: { text: string }) {
  return <div className="empty">{text}</div>;
}
export function Stat({
  label,
  value,
  icon,
}: {
  label: string;
  value: string | number;
  icon: string;
}) {
  return (
    <div className="stat">
      <span>{icon}</span>
      <div>
        <small>{label}</small>
        <strong>{value}</strong>
      </div>
    </div>
  );
}
export function BookCard({ book }: { book: any }) {
  return (
    <Link className="book-card" to={`/books/${book.id}`}>
      <img
        src={book.cover}
        alt={`Обложка: ${book.title}`}
        onError={(e) => {
          (e.currentTarget as HTMLImageElement).src =
            "https://placehold.co/240x320?text=Book";
        }}
      />
      <div className="book-info">
        <small>{book.category}</small>
        <h3>{book.title}</h3>
        <p>{book.author}</p>
        <span className={book.available ? "available" : "unavailable"}>
          {book.available
            ? `Доступно: ${book.available}`
            : "Нет свободных копий"}
        </span>
      </div>
    </Link>
  );
}
