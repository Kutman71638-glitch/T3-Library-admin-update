import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";

import { initialBooks, initialLoans, initialUsers } from "../data";
import type { Book, Loan, User } from "../types";

type LibraryState = {
  books: Book[];
  users: User[];
  loans: Loan[];
  categories: string[];
};

type StoredLibraryState = LibraryState & {
  accounts: { userId: number; passwordHash: string }[];
};

type LibraryValue = LibraryState & {
  addBook: (
    book: Omit<Book, "id" | "qr">,
    files?: { cover: File; pdf: File },
  ) => Promise<Book>;
  deleteBook: (id: number) => Promise<void>;
  serverError: string;
  refreshAdminUsers: () => Promise<User[]>;
  deleteUser: (id: number) => Promise<void>;
  addCategory: (name: string) => void;
  deleteCategory: (name: string) => void;
  toggleUserBlocked: (id: number) => Promise<void>;
  authenticate: (identifier: string, password: string) => Promise<User>;
  registerStudent: (input: {
    name: string;
    email: string;
    phone: string;
    group: string;
    password: string;
  }) => Promise<User>;
  createAdmin: (
    actorId: number,
    input: { username: string; name: string; phone: string; password: string },
  ) => Promise<void>;
  issueLoan: (studentId: number, bookId: number, days: number) => void;
  returnLoan: (id: number) => void;
  payFine: (id: number) => void;
};

const storageKey = "library_admin_state";
const LibraryContext = createContext<LibraryValue | null>(null);

async function hashPassword(password: string) {
  const digest = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(password),
  );
  return Array.from(new Uint8Array(digest), (byte) =>
    byte.toString(16).padStart(2, "0"),
  ).join("");
}

function loadState(): StoredLibraryState {
  try {
    const saved = localStorage.getItem(storageKey);
    if (saved) {
      const state = JSON.parse(saved) as Partial<StoredLibraryState>;
      const users = state.users || initialUsers;
      return {
        books: state.books || initialBooks,
        users: users.some((user) => user.id === 1)
          ? users
          : [initialUsers[0], ...users],
        loans: state.loans || initialLoans,
        categories: state.categories || [
          ...new Set(initialBooks.map((book) => book.category)),
        ],
        accounts: state.accounts || [],
      };
    }
  } catch {
    // Keep the demo state when saved browser data is invalid.
  }

  return {
    books: initialBooks,
    users: initialUsers,
    loans: initialLoans,
    categories: [...new Set(initialBooks.map((book) => book.category))],
    accounts: [],
  };
}

export function LibraryProvider({ children }: { children: ReactNode }) {
  const [initialState] = useState(loadState);
  const [books, setBooks] = useState(initialState.books);
  const [users, setUsers] = useState(initialState.users);
  const [loans, setLoans] = useState(initialState.loans);
  const [categories, setCategories] = useState(initialState.categories);
  const [accounts, setAccounts] = useState(initialState.accounts);
  const [serverError, setServerError] = useState("");

  useEffect(() => {
    if (import.meta.env.VITE_USE_MOCKS !== "false") return;
    import("../api/client")
      .then(({ api }) => api.get<Book[]>("/books"))
      .then(({ data }) => {
        setBooks(data);
        setServerError("");
      })
      .catch((error: unknown) => {
        const message =
          typeof error === "object" &&
          error !== null &&
          "response" in error &&
          typeof error.response === "object" &&
          error.response !== null &&
          "data" in error.response &&
          typeof error.response.data === "object" &&
          error.response.data !== null &&
          "message" in error.response.data
            ? String(error.response.data.message)
            : "Не удалось загрузить книги с сервера.";
        setServerError(message);
      });
  }, []);

  useEffect(() => {
    localStorage.setItem(
      storageKey,
      JSON.stringify({ books, users, loans, categories, accounts }),
    );
  }, [books, users, loans, categories, accounts]);

  const value = useMemo<LibraryValue>(
    () => ({
      books,
      users,
      loans,
      categories,
      serverError,
      refreshAdminUsers: async () => {
        if (import.meta.env.VITE_USE_MOCKS === "false") {
          const { api } = await import("../api/client");
          const { data } = await api.get<User[]>("/admin/users");
          setUsers(data);
          return data;
        }
        return users;
      },
      deleteUser: async (id) => {
        if (import.meta.env.VITE_USE_MOCKS === "false") {
          const { api } = await import("../api/client");
          await api.delete(`/admin/users/${id}`);
        } else {
          if (loans.some((loan) => loan.studentId === id)) {
            throw new Error(
              "У пользователя есть история выдач. Заблокируйте аккаунт вместо удаления.",
            );
          }
          setAccounts((current) =>
            current.filter((account) => account.userId !== id),
          );
        }
        setUsers((current) => current.filter((account) => account.id !== id));
      },
      authenticate: async (identifier, password) => {
        const normalized = identifier.trim().toLowerCase();
        const accountUser = users.find(
          (user) =>
            user.email.toLowerCase() === normalized ||
            user.username?.toLowerCase() === normalized,
        );
        if (!accountUser || accountUser.blocked) {
          throw new Error("Пользователь не найден или заблокирован.");
        }

        const account = accounts.find((item) => item.userId === accountUser.id);
        const demoLogin =
          (accountUser.email === "admin@library.test" ||
            accountUser.email === "student@library.test") &&
          password === "1234";
        const valid = account
          ? (await hashPassword(password)) === account.passwordHash
          : demoLogin;
        if (!valid) throw new Error("Неверное имя пользователя или пароль.");
        return accountUser;
      },
      registerStudent: async ({ name, email, phone, group, password }) => {
        const normalizedEmail = email.trim().toLowerCase();
        if (!name.trim() || !/^\+?[0-9\s()-]{7,20}$/.test(phone.trim())) {
          throw new Error("Укажите ФИО и корректный номер телефона.");
        }
        if (
          users.some(
            (user) => user.email.trim().toLowerCase() === normalizedEmail,
          )
        ) {
          throw new Error("Пользователь с таким email уже зарегистрирован.");
        }
        if (password.length < 4) {
          throw new Error("Пароль должен содержать не менее 4 символов.");
        }

        const user: User = {
          id: Date.now(),
          name: name.trim(),
          email: normalizedEmail,
          username: normalizedEmail,
          phone: phone.trim(),
          group: group.trim(),
          role: "STUDENT",
        };
        const passwordHash = await hashPassword(password);
        setUsers((current) => [...current, user]);
        setAccounts((current) => [
          ...current,
          { userId: user.id, passwordHash },
        ]);
        return user;
      },
      createAdmin: async (actorId, { username, name, phone, password }) => {
        if (users.find((user) => user.id === actorId)?.role !== "ADMIN") {
          throw new Error(
            "Добавлять администраторов может только администратор.",
          );
        }
        const normalizedUsername = username.trim();
        if (!/^Admin_[A-Za-z0-9_]+$/.test(normalizedUsername)) {
          throw new Error(
            "Имя администратора должно быть в формате Admin_Kutman.",
          );
        }
        if (!name.trim() || !/^\+?[0-9\s()-]{7,20}$/.test(phone.trim())) {
          throw new Error("Укажите ФИО и корректный номер телефона.");
        }
        if (
          users.some(
            (user) =>
              user.username?.toLowerCase() === normalizedUsername.toLowerCase(),
          )
        ) {
          throw new Error("Такое имя администратора уже используется.");
        }
        const minPasswordLength =
          import.meta.env.VITE_USE_MOCKS === "false" ? 8 : 4;
        if (password.length < minPasswordLength) {
          throw new Error(
            `Пароль должен содержать не менее ${minPasswordLength} символов.`,
          );
        }

        if (import.meta.env.VITE_USE_MOCKS === "false") {
          const { api } = await import("../api/client");
          const { data } = await api.post<User>("/admin/users/admins", {
            username: normalizedUsername,
            name: name.trim(),
            phone: phone.trim(),
            password,
          });
          setUsers((current) => [...current, data]);
          return;
        }

        const user: User = {
          id: Date.now(),
          name: name.trim(),
          email: "",
          username: normalizedUsername,
          phone: phone.trim(),
          role: "ADMIN",
        };
        const passwordHash = await hashPassword(password);
        setUsers((current) => [...current, user]);
        setAccounts((current) => [
          ...current,
          { userId: user.id, passwordHash },
        ]);
      },
      addBook: async (book, files) => {
        if (import.meta.env.VITE_USE_MOCKS === "false") {
          if (!files) throw new Error("Выберите обложку и PDF книги.");
          const form = new FormData();
          form.append("title", book.title);
          form.append("author", book.author);
          form.append("category", book.category);
          form.append("description", book.description);
          form.append("copies", String(book.copies));
          form.append("year", String(book.year));
          form.append("cover", files.cover);
          form.append("pdf", files.pdf);

          const { api } = await import("../api/client");
          const { data } = await api.post<Book>("/admin/books", form, {
            timeout: 120_000,
          });
          setBooks((current) => [...current, data]);
          setServerError("");
          return data;
        }

        const id = Date.now();
        const created = {
          ...book,
          id,
          qr: `T3-BOOK-${String(id).slice(-6)}`,
        };
        setBooks((current) => [...current, created]);
        return created;
      },
      deleteBook: async (id) => {
        if (import.meta.env.VITE_USE_MOCKS === "false") {
          const { api } = await import("../api/client");
          await api.delete(`/admin/books/${id}`);
        }
        setBooks((current) => current.filter((book) => book.id !== id));
      },
      addCategory: (name) => {
        setCategories((current) =>
          current.some((item) => item.toLowerCase() === name.toLowerCase())
            ? current
            : [...current, name],
        );
      },
      deleteCategory: (name) => {
        setCategories((current) => current.filter((item) => item !== name));
      },
      toggleUserBlocked: async (id) => {
        if (import.meta.env.VITE_USE_MOCKS === "false") {
          const { api } = await import("../api/client");
          const { data } = await api.patch<User>(`/admin/users/${id}/block`);
          setUsers((current) =>
            current.map((user) => (user.id === id ? data : user)),
          );
          return;
        }
        setUsers((current) =>
          current.map((user) =>
            user.id === id ? { ...user, blocked: !user.blocked } : user,
          ),
        );
      },
      issueLoan: (studentId, bookId, days) => {
        setLoans((current) => {
          const now = new Date();
          const due = new Date(now);
          due.setDate(due.getDate() + days);
          return [
            ...current,
            {
              id: Date.now(),
              bookId,
              studentId,
              issuedAt: now.toISOString().slice(0, 10),
              dueAt: due.toISOString().slice(0, 10),
              returned: false,
              fine: 0,
              paid: false,
            },
          ];
        });
        setBooks((current) =>
          current.map((book) =>
            book.id === bookId
              ? { ...book, available: Math.max(0, book.available - 1) }
              : book,
          ),
        );
      },
      returnLoan: (id) => {
        setLoans((current) =>
          current.map((loan) => {
            if (loan.id !== id) return loan;
            const overdue =
              !loan.returned &&
              loan.dueAt < new Date().toISOString().slice(0, 10);
            return {
              ...loan,
              returned: true,
              fine: overdue ? Math.max(loan.fine, 120) : loan.fine,
            };
          }),
        );
        setBooks((current) => {
          const loan = loans.find((item) => item.id === id);
          if (!loan || loan.returned) return current;
          return current.map((book) =>
            book.id === loan.bookId
              ? {
                  ...book,
                  available: Math.min(book.copies, book.available + 1),
                }
              : book,
          );
        });
      },
      payFine: (id) => {
        setLoans((current) =>
          current.map((loan) =>
            loan.id === id && loan.fine > 0
              ? {
                  ...loan,
                  paid: true,
                  paidAt: new Date().toISOString(),
                  paymentMethod: "cash",
                }
              : loan,
          ),
        );
      },
    }),
    [books, users, loans, categories, accounts, serverError],
  );

  return (
    <LibraryContext.Provider value={value}>{children}</LibraryContext.Provider>
  );
}

export function useLibrary() {
  const value = useContext(LibraryContext);
  if (!value) throw new Error("useLibrary must be used inside LibraryProvider");
  return value;
}
