import axios from "axios";
import { useEffect, useMemo, useState } from "react";
import {
  Link,
  useNavigate,
  useParams,
  useSearchParams,
} from "react-router-dom";
import { useAuth } from "../store/AuthContext";
import { useLibrary } from "../store/LibraryContext";
import type { Book, User } from "../types";
import { BookCard, Button, Empty, PageTitle, Stat } from "../components/UI";
import { QRCodeSVG } from "qrcode.react";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
} from "recharts";
import { BookOpen } from "lucide-react";
const money = (n: number) => new Intl.NumberFormat("ru-RU").format(n) + " сом";
function requestErrorMessage(error: unknown, fallback: string) {
  if (axios.isAxiosError<{ message?: string }>(error)) {
    return error.response?.data?.message || error.message;
  }
  return error instanceof Error ? error.message : fallback;
}
export function Home() {
  const { books } = useLibrary();
  return (
    <>
      <section className="hero">
        <div>
          <span className="eyebrow">ТВОЯ БИБЛИОТЕКА · ТВОИ ВОЗМОЖНОСТИ</span>
          <h1>
            Знания открывают
            <br />
            <em>новые горизонты.</em>
          </h1>
          <p>
            Находите нужные книги, изучайте новое и читайте в удобное время.
          </p>
          <Link className="btn primary" to="/books">
            Перейти в каталог
          </Link>
        </div>
        <div className="hero-art">
          <div className="hero-book">
            <BookOpen size={76} />
            <span>
              READ
              <br />
              MORE
            </span>
          </div>
          <div className="hero-orbit" />
        </div>
      </section>
      <div className="section-head">
        <div>
          <span className="eyebrow">ВЫБОР БИБЛИОТЕКИ</span>
          <h2>Популярные книги</h2>
        </div>
        <Link to="/books">Весь каталог →</Link>
      </div>
      <div className="book-grid">
        {books.slice(0, 3).map((b) => (
          <BookCard key={b.id} book={b} />
        ))}
      </div>
      <div className="info-strip">
        <div>
          <strong>24/7</strong>
          <span>Доступ к каталогу</span>
        </div>
        <div>
          <strong>{books.length}+</strong>
          <span>Книг в демо-каталоге</span>
        </div>
        <div>
          <strong>PDF</strong>
          <span>Онлайн-чтение</span>
        </div>
      </div>
    </>
  );
}
export function Catalog() {
  const { books, categories } = useLibrary();
  const [q, setQ] = useState("");
  const [cat, setCat] = useState("Все категории");
  const [page, setPage] = useState(1);
  const filtered = useMemo(
    () =>
      books.filter(
        (b) =>
          (b.title.toLowerCase().includes(q.toLowerCase()) ||
            b.author.toLowerCase().includes(q.toLowerCase())) &&
          (cat === "Все категории" || b.category === cat),
      ),
    [q, cat, books],
  );
  const cats = ["Все категории", ...categories];
  return (
    <>
      <PageTitle
        title="Каталог книг"
        sub="Найдите книгу для учёбы, работы или вдохновения."
      />
      <div className="filters">
        <input
          placeholder="Поиск по названию или автору..."
          value={q}
          onChange={(e) => {
            setQ(e.target.value);
            setPage(1);
          }}
        />
        <select value={cat} onChange={(e) => setCat(e.target.value)}>
          {cats.map((c) => (
            <option key={c}>{c}</option>
          ))}
        </select>
        <select
          onChange={(e) => {
            if (e.target.value === "az") {
            }
          }}
        >
          <option>Сортировка</option>
          <option value="az">По названию</option>
          <option>Сначала новые</option>
        </select>
      </div>
      <div className="result-line">Найдено книг: {filtered.length}</div>
      {filtered.length ? (
        <div className="book-grid">
          {filtered.map((b) => (
            <BookCard key={b.id} book={b} />
          ))}
        </div>
      ) : (
        <Empty text="По вашему запросу ничего не найдено." />
      )}
    </>
  );
}
export function BookDetails() {
  const { id } = useParams();
  const { user } = useAuth();
  const { books } = useLibrary();
  const book = books.find((b) => b.id === Number(id));
  if (!book) return <Empty text="Книга не найдена" />;
  return (
    <>
      <Link to="/books" className="back">
        ← Назад в каталог
      </Link>
      <div className="detail">
        <img src={book.cover} alt={book.title} />
        <div>
          <span className="eyebrow">{book.category}</span>
          <h1>{book.title}</h1>
          <h3>{book.author}</h3>
          <p>{book.description}</p>
          <p>Год издания: {book.year}</p>
          <p>Всего экземпляров: {book.copies}</p>
          <p>
            Доступно: <b>{book.available}</b>
          </p>
          {user ? (
            <Link className="btn primary" to={`/books/${book.id}/read`}>
              Читать онлайн
            </Link>
          ) : (
            <Link className="btn primary" to="/login">
              Войдите, чтобы читать онлайн
            </Link>
          )}
          {book.pdfUrl ? (
            user ? (
              <a
                className="btn ghost"
                href={book.pdfUrl}
                target="_blank"
                rel="noreferrer"
              >
                Открыть PDF
              </a>
            ) : (
              <Link className="btn ghost" to="/login">
                Войдите, чтобы открыть PDF
              </Link>
            )
          ) : null}
          <div className="qr-card">
            <QRCodeSVG value={book.qr} size={90} />
            <div>
              <b>QR-код книги</b>
              <small>{book.qr}</small>
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
export function QRBook() {
  const { code } = useParams();
  const { books } = useLibrary();
  const book = books.find((b) => b.qr === code);
  return book ? (
    <BookDetailsByBook book={book} />
  ) : (
    <Empty text="Книга с таким QR-кодом не найдена." />
  );
}
function BookDetailsByBook({ book }: { book: Book }) {
  const { user } = useAuth();
  return (
    <>
      <PageTitle title="Информация о книге" />
      <div className="detail">
        <img src={book.cover} alt={book.title} />
        <div>
          <span className="eyebrow">{book.category}</span>
          <h1>{book.title}</h1>
          <h3>{book.author}</h3>
          <p>{book.description}</p>
          <p>Свободных копий: {book.available}</p>
          <Link to="/login" className="btn primary">
            Войдите, чтобы читать онлайн
          </Link>
          {book.pdfUrl ? (
            user ? (
              <a
                className="btn ghost"
                href={book.pdfUrl}
                target="_blank"
                rel="noreferrer"
              >
                Открыть PDF
              </a>
            ) : (
              <Link className="btn ghost" to="/login">
                Войдите, чтобы открыть PDF
              </Link>
            )
          ) : null}
        </div>
      </div>
    </>
  );
}
export function Login() {
  const { login, register } = useAuth();
  const nav = useNavigate();
  const [sp] = useSearchParams();
  const serverMode = import.meta.env.VITE_USE_MOCKS === "false";
  const [isRegistering, setIsRegistering] = useState(false);
  const [name, setName] = useState("");
  const [email, setEmail] = useState(
    serverMode ? "Admin_Kutman" : "student@library.test",
  );
  const [phone, setPhone] = useState("");
  const [group, setGroup] = useState("");
  const [password, setPassword] = useState(serverMode ? "" : "1234");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      const account = isRegistering
        ? await register({ name, email, phone, group, password })
        : await login(email, password);
      nav(account.role === "ADMIN" ? "/admin" : "/profile");
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Не удалось выполнить вход",
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="login-wrap">
      <form className="login-card" onSubmit={submit}>
        <span className="eyebrow">Т3 · ONLINE LIBRARY</span>
        <h1>{isRegistering ? "Регистрация" : "С возвращением"}</h1>
        <p>
          {isRegistering
            ? "Создайте аккаунт читателя, чтобы библиотека могла связаться с вами."
            : "Войдите в свой аккаунт библиотеки."}
        </p>
        {sp.get("expired") && (
          <div className="alert">Сессия истекла. Войдите снова.</div>
        )}
        {isRegistering && (
          <label>
            ФИО
            <input
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </label>
        )}
        <label>
          {isRegistering ? "Email" : "Email или имя пользователя"}
          <input
            type={isRegistering ? "email" : "text"}
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
        </label>
        {isRegistering && (
          <>
            <label>
              Номер телефона
              <input
                type="tel"
                required
                pattern="\+?[0-9\s()-]{7,20}"
                placeholder="+996 700 123 456"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
              />
            </label>
            <label>
              Группа (необязательно)
              <input value={group} onChange={(e) => setGroup(e.target.value)} />
            </label>
          </>
        )}
        <label>
          Пароль
          <input
            type="password"
            required
            minLength={import.meta.env.VITE_USE_MOCKS === "false" ? 8 : 4}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
        </label>
        {error && <div className="alert">{error}</div>}
        <Button type="submit">
          {busy ? "Подождите..." : isRegistering ? "Создать аккаунт" : "Войти"}
        </Button>
        <button
          className="text-btn"
          type="button"
          onClick={() => {
            if (!isRegistering) {
              setEmail("");
              setPassword("");
            } else {
              setEmail(serverMode ? "Admin_Kutman" : "student@library.test");
              setPassword(serverMode ? "" : "1234");
            }
            setIsRegistering((current) => !current);
            setError("");
          }}
        >
          {isRegistering ? "Уже есть аккаунт? Войти" : "Зарегистрироваться"}
        </button>
        <small className="hint">
          {serverMode ? (
            <>
              Пароль администратора задаётся в server/.env. Читатели могут
              зарегистрироваться.
            </>
          ) : (
            <>
              Демо: student@library.test / 1234
              <br />
              Администратор: Admin_Kutman / 1234
            </>
          )}
        </small>
      </form>
    </div>
  );
}
export function ReadBook() {
  const { id } = useParams();
  const { books } = useLibrary();
  const book = books.find((b) => b.id === Number(id));
  return (
    <>
      <PageTitle
        title={book?.title || "Чтение книги"}
        sub="Демонстрационный просмотрщик PDF"
      />
      {book?.pdfUrl ? (
        <iframe
          title={`PDF книги: ${book.title}`}
          src={book.pdfUrl}
          style={{
            width: "100%",
            height: "75vh",
            minHeight: 480,
            border: 0,
            borderRadius: 12,
          }}
        />
      ) : (
        <div className="pdf-placeholder">
          <BookOpen size={54} />
          <h2>PDF пока не загружен</h2>
          <p>Попросите администратора добавить файл книги.</p>
        </div>
      )}
    </>
  );
}
export function Profile() {
  const { user } = useAuth();
  const { books, loans } = useLibrary();
  const userLoans = loans.filter((l) => l.studentId === user?.id);
  return (
    <>
      <PageTitle
        title="Мои книги"
        sub={`Добро пожаловать, ${user?.name || "студент"}. Здесь ваша библиотека.`}
      />
      <div className="stats">
        <Stat
          label="Книг на руках"
          value={userLoans.filter((l) => !l.returned).length}
          icon="▤"
        />
        <Stat
          label="Текущие штрафы"
          value={money(
            userLoans.filter((l) => !l.paid).reduce((a, l) => a + l.fine, 0),
          )}
          icon="₸"
        />
        <Stat label="История выдач" value={userLoans.length} icon="↗" />
      </div>
      <div className="panel">
        <h2>Активные выдачи</h2>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Книга</th>
                <th>Дата выдачи</th>
                <th>Вернуть до</th>
                <th>Статус</th>
                <th>Штраф</th>
              </tr>
            </thead>
            <tbody>
              {userLoans
                .filter((l) => !l.returned)
                .map((l) => (
                  <tr key={l.id}>
                    <td>{books.find((b) => b.id === l.bookId)?.title}</td>
                    <td>{l.issuedAt}</td>
                    <td>{l.dueAt}</td>
                    <td>
                      <span className="pill">
                        {l.fine ? "Просрочено" : "В срок"}
                      </span>
                    </td>
                    <td>{money(l.fine)}</td>
                  </tr>
                ))}
            </tbody>
          </table>
        </div>
      </div>
      <div className="panel">
        <h2>Профиль</h2>
        <p>
          {user?.name} · {user?.email} · {user?.phone || "Телефон не указан"} ·{" "}
          {user?.group}
        </p>
        <Button
          kind="ghost"
          onClick={() => alert("Смена пароля подключается через API.")}
        >
          Сменить пароль
        </Button>
      </div>
    </>
  );
}
export function AdminDashboard() {
  const { books, loans } = useLibrary();
  const activeLoans = loans.filter((loan) => !loan.returned);
  const today = new Date().toISOString().slice(0, 10);
  const debtors = loans.filter(
    (loan) =>
      (loan.fine > 0 && !loan.paid) || (!loan.returned && loan.dueAt < today),
  );
  const debtorCount = new Set(debtors.map((loan) => loan.studentId)).size;
  const assessedFine = loans.reduce((sum, loan) => sum + loan.fine, 0);
  const collectedFine = loans
    .filter((loan) => loan.paid)
    .reduce((sum, loan) => sum + loan.fine, 0);
  const unpaidFine = loans
    .filter((loan) => !loan.paid)
    .reduce((sum, loan) => sum + loan.fine, 0);
  const activity = Array.from({ length: 7 }, (_, index) => {
    const date = new Date();
    date.setDate(date.getDate() - (6 - index));
    const dateKey = date.toISOString().slice(0, 10);
    return {
      day: date.toLocaleDateString("ru-RU", { weekday: "short" }),
      count: loans.filter((loan) => loan.issuedAt === dateKey).length,
    };
  });
  return (
    <>
      <PageTitle
        title="Панель управления"
        sub="Обзор библиотеки и текущих операций."
      />
      <div className="stats">
        <Stat label="Всего книг" value={books.length} icon="▤" />
        <Stat label="Выдано сейчас" value={activeLoans.length} icon="↗" />
        <Stat label="Должников" value={debtorCount} icon="!" />
        <Stat label="Штрафов начислено" value={money(assessedFine)} icon="₸" />
        <Stat label="Штрафов получено" value={money(collectedFine)} icon="✓" />
        <Stat label="Осталось получить" value={money(unpaidFine)} icon="!" />
      </div>
      <div className="panel">
        <h2>Активность библиотеки</h2>
        <div style={{ width: "100%", height: 260 }}>
          <ResponsiveContainer>
            <BarChart data={activity}>
              <XAxis dataKey="day" />
              <YAxis />
              <Tooltip />
              <Bar dataKey="count" fill="#b68b55" radius={[6, 6, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>
      <div className="quick-links">
        <Link to="/admin/books">Управление книгами →</Link>
        <Link to="/admin/students">Студенты →</Link>
        <Link to="/admin/loans">Выдача и возврат →</Link>
        <Link to="/admin/debts">Задолженности →</Link>
      </div>
    </>
  );
}
export function AdminBooks() {
  const { books, categories, addBook, deleteBook } = useLibrary();
  const serverMode = import.meta.env.VITE_USE_MOCKS === "false";
  const [title, setTitle] = useState("");
  const [author, setAuthor] = useState("");
  const [category, setCategory] = useState(categories[0] || "");
  const [copies, setCopies] = useState(1);
  const [coverFile, setCoverFile] = useState<File | null>(null);
  const [pdfFile, setPdfFile] = useState<File | null>(null);
  const [coverPreview, setCoverPreview] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!coverFile) {
      setCoverPreview("");
      return;
    }
    const preview = URL.createObjectURL(coverFile);
    setCoverPreview(preview);
    return () => URL.revokeObjectURL(preview);
  }, [coverFile]);

  async function add(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    if (!title.trim() || !author.trim() || !category || copies < 1) return;
    if (serverMode && (!coverFile || !pdfFile)) {
      setError("Выберите изображение обложки и PDF книги.");
      return;
    }
    if (coverFile && coverFile.size > 10 * 1024 * 1024) {
      setError("Размер обложки не должен превышать 10 МБ.");
      return;
    }
    if (pdfFile && pdfFile.size > 50 * 1024 * 1024) {
      setError("Размер PDF не должен превышать 50 МБ.");
      return;
    }

    setBusy(true);
    try {
      await addBook(
        {
          title: title.trim(),
          author: author.trim(),
          category,
          description: "Добавленная в библиотеку книга.",
          copies,
          available: copies,
          cover: "https://placehold.co/240x320?text=Book",
          year: new Date().getFullYear(),
        },
        serverMode && coverFile && pdfFile
          ? { cover: coverFile, pdf: pdfFile }
          : undefined,
      );
      setTitle("");
      setAuthor("");
      setCopies(1);
      setCoverFile(null);
      setPdfFile(null);
    } catch (uploadError) {
      setError(
        axios.isAxiosError<{ message?: string }>(uploadError)
          ? uploadError.response?.data?.message || uploadError.message
          : uploadError instanceof Error
            ? uploadError.message
            : "Не удалось добавить книгу.",
      );
    } finally {
      setBusy(false);
    }
  }

  async function removeBook(id: number) {
    setError("");
    try {
      await deleteBook(id);
    } catch (deleteError) {
      setError(
        deleteError instanceof Error
          ? deleteError.message
          : "Не удалось удалить книгу.",
      );
    }
  }
  return (
    <>
      <PageTitle
        title="Управление книгами"
        sub="Добавляйте книги и загружайте файлы, доступные читателям."
      />
      <form className="inline-form book-form" onSubmit={add}>
        <input
          placeholder="Название книги"
          required
          value={title}
          onChange={(e) => setTitle(e.target.value)}
        />
        <input
          placeholder="Автор"
          required
          value={author}
          onChange={(e) => setAuthor(e.target.value)}
        />
        <select value={category} onChange={(e) => setCategory(e.target.value)}>
          {categories.map((item) => (
            <option key={item}>{item}</option>
          ))}
        </select>
        <input
          type="number"
          min="1"
          max="10000"
          required
          aria-label="Количество экземпляров"
          placeholder="Количество экземпляров"
          value={copies}
          onChange={(e) => setCopies(Number(e.target.value))}
        />
        {serverMode ? (
          <>
            <label>
              Обложка (JPG, PNG, WebP; до 10 МБ)
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                required
                className="book-file-input"
                onChange={(e) => setCoverFile(e.target.files?.[0] || null)}
              />
            </label>
            <label>
              Файл книги (PDF; до 50 МБ)
              <input
                type="file"
                accept="application/pdf,.pdf"
                required
                className="book-file-input"
                onChange={(e) => setPdfFile(e.target.files?.[0] || null)}
              />
            </label>
            <p className="muted">
              Если при чтении PDF Cloudinary показывает ошибку 401, откройте
              настройки Security в Cloudinary и включите Allow delivery of PDF
              and ZIP files. После этого CDN может некоторое время отдавать
              закешированную ошибку.
            </p>
            {coverPreview && (
              <img
                src={coverPreview}
                alt="Предпросмотр обложки"
                className="book-cover-preview"
              />
            )}
          </>
        ) : (
          <p className="muted">
            Чтобы загружать обложки и PDF в Cloudinary, запустите backend и
            установите VITE_USE_MOCKS=false.
          </p>
        )}
        <Button type="submit" disabled={busy}>
          {busy ? "Загрузка..." : "Добавить книгу"}
        </Button>
      </form>
      {error && <div className="alert">{error}</div>}
      <div className="panel">
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Обложка / PDF</th>
                <th>Книга</th>
                <th>Автор</th>
                <th>Категория</th>
                <th>Копии</th>
                <th>Доступно</th>
                <th>Действие</th>
              </tr>
            </thead>
            <tbody>
              {books.map((b) => (
                <tr key={b.id}>
                  <td>
                    <img
                      src={b.cover}
                      alt={`Обложка: ${b.title}`}
                      style={{
                        width: 36,
                        height: 48,
                        objectFit: "cover",
                        verticalAlign: "middle",
                      }}
                    />
                    {b.pdfUrl && (
                      <a
                        className="text-btn"
                        href={b.pdfUrl}
                        target="_blank"
                        rel="noreferrer"
                      >
                        PDF
                      </a>
                    )}
                  </td>
                  <td>{b.title}</td>
                  <td>{b.author}</td>
                  <td>{b.category}</td>
                  <td>{b.copies}</td>
                  <td>{b.available}</td>
                  <td>
                    <button
                      className="text-btn"
                      onClick={() => removeBook(b.id)}
                    >
                      Удалить
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </>
  );
}
export function AdminCategories() {
  const { categories, addCategory, deleteCategory } = useLibrary();
  const [v, setV] = useState("");
  return (
    <>
      <PageTitle title="Категории" sub="Управление разделами каталога." />
      <form
        className="inline-form"
        onSubmit={(e) => {
          e.preventDefault();
          if (v.trim()) addCategory(v.trim());
          setV("");
        }}
      >
        <input
          placeholder="Название категории"
          value={v}
          onChange={(e) => setV(e.target.value)}
        />
        <Button type="submit">Добавить категорию</Button>
      </form>
      <div className="category-list">
        {categories.map((c) => (
          <div key={c}>
            {c}
            <button className="text-btn" onClick={() => deleteCategory(c)}>
              Удалить
            </button>
          </div>
        ))}
      </div>
    </>
  );
}
export function AdminStudents() {
  const {
    users,
    toggleUserBlocked,
    createAdmin,
    refreshAdminUsers,
    deleteUser,
  } = useLibrary();
  const { user } = useAuth();
  const [q, setQ] = useState("");
  const [username, setUsername] = useState("Admin_");
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [adminError, setAdminError] = useState("");
  const [adminMessage, setAdminMessage] = useState("");
  const [usersLoading, setUsersLoading] = useState(false);

  async function reloadUsers(options: { clearError?: boolean } = {}) {
    setUsersLoading(true);
    if (options.clearError !== false) setAdminError("");
    try {
      await refreshAdminUsers();
    } catch (error) {
      setAdminError(
        requestErrorMessage(error, "Не удалось загрузить пользователей."),
      );
    } finally {
      setUsersLoading(false);
    }
  }

  useEffect(() => {
    void reloadUsers();
  }, []);

  async function toggleBlocked(account: User) {
    setAdminError("");
    try {
      await toggleUserBlocked(account.id);
    } catch (error) {
      const message = requestErrorMessage(
        error,
        "Не удалось изменить статус пользователя.",
      );
      await reloadUsers({ clearError: false });
      setAdminError(message);
    }
  }

  async function removeAccount(account: User) {
    const accountLabel = account.username || account.email || account.name;
    if (!window.confirm(`Удалить пользователя «${accountLabel}»?`)) return;
    setAdminError("");
    setAdminMessage("");
    try {
      await deleteUser(account.id);
      setAdminMessage(`Пользователь «${accountLabel}» удалён.`);
    } catch (error) {
      setAdminError(
        requestErrorMessage(error, "Не удалось удалить пользователя."),
      );
    }
  }

  async function submitAdmin(e: React.FormEvent) {
    e.preventDefault();
    setAdminError("");
    setAdminMessage("");
    if (!user) return;
    try {
      await createAdmin(user.id, { username, name, phone, password });
      setAdminMessage(`Аккаунт ${username.trim()} создан.`);
      setUsername("Admin_");
      setName("");
      setPhone("");
      setPassword("");
    } catch (error) {
      setAdminError(
        error instanceof Error ? error.message : "Не удалось создать аккаунт.",
      );
    }
  }

  return (
    <>
      <PageTitle
        title="Пользователи"
        sub="Студенты и администраторы библиотеки."
      />
      <input
        className="search-input"
        placeholder="Поиск по ФИО, логину, телефону или email"
        value={q}
        onChange={(e) => setQ(e.target.value)}
      />
      {import.meta.env.VITE_USE_MOCKS === "false" && (
        <Button onClick={() => void reloadUsers()} disabled={usersLoading}>
          {usersLoading ? "Обновление..." : "Обновить список"}
        </Button>
      )}
      <div className="panel">
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>ФИО / логин</th>
                <th>Роль</th>
                <th>Email</th>
                <th>Телефон</th>
                <th>Группа</th>
                <th>Статус</th>
                <th>Действие</th>
              </tr>
            </thead>
            <tbody>
              {users
                .filter((account) =>
                  `${account.name} ${account.username || ""} ${account.email} ${account.phone || ""}`
                    .toLowerCase()
                    .includes(q.toLowerCase()),
                )
                .map((account) => (
                  <tr key={account.id}>
                    <td>
                      {account.name}
                      {account.username && (
                        <small className="muted" style={{ display: "block" }}>
                          {account.username}
                        </small>
                      )}
                    </td>
                    <td>
                      {account.role === "ADMIN" ? "Администратор" : "Студент"}
                    </td>
                    <td>{account.email || "—"}</td>
                    <td>{account.phone || "—"}</td>
                    <td>{account.group || "—"}</td>
                    <td>{account.blocked ? "Заблокирован" : "Активен"}</td>
                    <td>
                      {account.id !== user?.id && (
                        <>
                          <button
                            className="text-btn"
                            onClick={() => void toggleBlocked(account)}
                          >
                            {account.blocked
                              ? "Разблокировать"
                              : "Заблокировать"}
                          </button>
                          <button
                            className="text-btn"
                            onClick={() => void removeAccount(account)}
                          >
                            Удалить
                          </button>
                        </>
                      )}
                    </td>
                  </tr>
                ))}
            </tbody>
          </table>
        </div>
      </div>
      <div className="panel">
        <h2>Добавить администратора</h2>
        <p className="muted">
          Новый администратор будет входить по имени пользователя, например
          Admin_Kutman.
        </p>
        <form className="inline-form" onSubmit={submitAdmin}>
          <input
            required
            pattern="Admin_[A-Za-z0-9_]+"
            title="Имя должно начинаться с Admin_, например Admin_Kutman"
            placeholder="Admin_Kutman"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
          />
          <input
            required
            placeholder="ФИО"
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
          <input
            required
            type="tel"
            pattern="\+?[0-9\s()-]{7,20}"
            placeholder="Телефон"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
          />
          <input
            required
            type="password"
            minLength={import.meta.env.VITE_USE_MOCKS === "false" ? 8 : 4}
            placeholder="Пароль (не менее 4 символов)"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
          <Button type="submit">Создать администратора</Button>
        </form>
        {adminError && <div className="alert">{adminError}</div>}
        {adminMessage && <p className="muted">{adminMessage}</p>}
      </div>
    </>
  );
}
export function AdminLoans() {
  const { loans, users, books, issueLoan, returnLoan, payFine } = useLibrary();
  const [studentId, setStudentId] = useState("");
  const [bookId, setBookId] = useState("");
  const [days, setDays] = useState(14);
  return (
    <>
      <PageTitle
        title="Выдача и возврат"
        sub="Активные выдачи, возвраты и штрафы."
      />
      <div className="panel">
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Студент</th>
                <th>Книга</th>
                <th>Выдана</th>
                <th>Вернуть до</th>
                <th>Штраф</th>
                <th>Действие</th>
              </tr>
            </thead>
            <tbody>
              {loans.map((l) => (
                <tr key={l.id}>
                  <td>{users.find((u) => u.id === l.studentId)?.name}</td>
                  <td>{books.find((b) => b.id === l.bookId)?.title}</td>
                  <td>{l.issuedAt}</td>
                  <td>{l.dueAt}</td>
                  <td>
                    {money(l.fine)}
                    {l.paid
                      ? l.paymentMethod === "cash"
                        ? " (оплачено наличными)"
                        : " (оплачено)"
                      : ""}
                  </td>
                  <td>
                    <button
                      className="text-btn"
                      onClick={() => returnLoan(l.id)}
                    >
                      Принять возврат
                    </button>
                    {l.fine > 0 && !l.paid && (
                      <button
                        className="text-btn"
                        onClick={() => payFine(l.id)}
                      >
                        Отметить оплату наличными
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
      <div className="panel">
        <h2>Выдать книгу</h2>
        <div className="inline-form">
          <select
            value={studentId}
            onChange={(e) => setStudentId(e.target.value)}
          >
            <option value="">Выберите студента</option>
            {users
              .filter((u) => u.role === "STUDENT" && !u.blocked)
              .map((u) => (
                <option key={u.id} value={u.id}>
                  {u.name}
                </option>
              ))}
          </select>
          <select value={bookId} onChange={(e) => setBookId(e.target.value)}>
            <option value="">Выберите доступную книгу</option>
            {books
              .filter((b) => b.available > 0)
              .map((b) => (
                <option key={b.id} value={b.id}>
                  {b.title}
                </option>
              ))}
          </select>
          <input
            type="number"
            min="1"
            max="365"
            value={days}
            onChange={(e) => setDays(Number(e.target.value))}
          />
          <Button
            onClick={() => {
              if (!studentId || !bookId) return;
              issueLoan(Number(studentId), Number(bookId), days);
              setStudentId("");
              setBookId("");
            }}
          >
            Выдать
          </Button>
        </div>
      </div>
    </>
  );
}

export function AdminDebts() {
  const { loans, users, books, payFine } = useLibrary();
  const [q, setQ] = useState("");
  const today = new Date().toISOString().slice(0, 10);
  const rows = loans
    .map((l) => ({
      ...l,
      student: users.find((u) => u.id === l.studentId),
      book: books.find((b) => b.id === l.bookId),
      overdue: !l.returned && l.dueAt < today,
    }))
    .filter((l) => (l.fine > 0 && !l.paid) || l.overdue)
    .filter((l) =>
      `${l.student?.name || ""} ${l.student?.email || ""} ${l.book?.title || ""}`
        .toLowerCase()
        .includes(q.toLowerCase()),
    );
  const total = rows.reduce((sum, l) => sum + (l.paid ? 0 : l.fine), 0);
  const students = new Set(rows.map((l) => l.studentId)).size;
  return (
    <>
      <PageTitle
        title="Задолженности"
        sub="Просроченные книги и неоплаченные штрафы по каждому студенту."
      />
      <div className="stats">
        <Stat label="Студентов с задолженностью" value={students} icon="!" />
        <Stat label="Записей с проблемой" value={rows.length} icon="▤" />
        <Stat label="Неоплаченные штрафы" value={money(total)} icon="₸" />
        <Stat
          label="Просроченные книги"
          value={rows.filter((l) => l.overdue).length}
          icon="↗"
        />
      </div>
      <div className="panel">
        <input
          className="search-input"
          placeholder="Поиск по студенту, email или книге"
          value={q}
          onChange={(e) => setQ(e.target.value)}
        />
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Студент</th>
                <th>Книга</th>
                <th>Выдана</th>
                <th>Вернуть до</th>
                <th>Статус книги</th>
                <th>Штраф</th>
                <th>Действие</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((l) => (
                <tr key={l.id}>
                  <td>
                    {l.student?.name || "Неизвестный студент"}
                    <small
                      style={{
                        display: "block",
                        color: "#91a1b5",
                        marginTop: 4,
                      }}
                    >
                      {l.student?.email}
                    </small>
                    <small
                      style={{
                        display: "block",
                        color: "#91a1b5",
                        marginTop: 4,
                      }}
                    >
                      {l.student?.phone || "Телефон не указан"}
                    </small>
                  </td>
                  <td>{l.book?.title || "Книга удалена"}</td>
                  <td>{l.issuedAt}</td>
                  <td>{l.dueAt}</td>
                  <td>
                    <span
                      className="pill"
                      style={
                        l.overdue
                          ? { background: "#4b3030", color: "#efb0a8" }
                          : {}
                      }
                    >
                      {l.returned
                        ? "Возвращена"
                        : l.overdue
                          ? "Просрочена"
                          : "На руках"}
                    </span>
                  </td>
                  <td>
                    {money(l.fine)}
                    {l.paid
                      ? ` · оплачено${l.paymentMethod === "cash" ? " наличными" : ""}${l.paidAt ? ` ${new Date(l.paidAt).toLocaleDateString("ru-RU")}` : ""}`
                      : ""}
                  </td>
                  <td>
                    {l.fine > 0 && !l.paid ? (
                      <button
                        className="text-btn"
                        onClick={() => payFine(l.id)}
                      >
                        Отметить оплату наличными
                      </button>
                    ) : (
                      <span className="muted">—</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {rows.length === 0 && (
            <Empty text="Задолженностей по этому запросу не найдено." />
          )}
        </div>
      </div>
      <p className="muted">
        Демонстрационные данные. В рабочей версии суммы штрафов, даты и статусы
        должны поступать из серверной базы данных.
      </p>
    </>
  );
}

export function Scan() {
  const [code, setCode] = useState("");
  return (
    <>
      <PageTitle title="QR-сканер" sub="Введите код с QR-наклейки книги." />
      <div className="panel scan-panel">
        <div className="scan-icon">▦</div>
        <input
          placeholder="Например, T3-BOOK-001"
          value={code}
          onChange={(e) => setCode(e.target.value)}
        />
        <Link className="btn primary" to={`/books/qr/${code}`}>
          Найти книгу
        </Link>
        <small>
          Доступ к камере телефона можно подключить отдельным бонусным модулем.
        </small>
      </div>
    </>
  );
}
export function ErrorPage({ code }: { code: 403 | 404 }) {
  return (
    <div className="error-page">
      <strong>{code}</strong>
      <h1>{code === 403 ? "Доступ запрещён" : "Страница не найдена"}</h1>
      <p>
        {code === 403
          ? "У вас нет прав для просмотра этой страницы."
          : "Возможно, страница была перемещена или удалена."}
      </p>
      <Link className="btn primary" to="/">
        На главную
      </Link>
    </div>
  );
}
