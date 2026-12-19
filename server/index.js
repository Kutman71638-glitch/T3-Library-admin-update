import "dotenv/config";

import bcrypt from "bcryptjs";
import { v2 as cloudinary } from "cloudinary";
import cors from "cors";
import express from "express";
import fs from "node:fs";
import path from "node:path";
import { randomUUID } from "node:crypto";
import jwt from "jsonwebtoken";
import multer from "multer";
import initSqlJs from "sql.js";

const port = Number(process.env.PORT || 8080);
const jwtSecret = process.env.JWT_SECRET;
const databasePath = process.env.DATABASE_PATH || "./data/library.sqlite";
const maxImageBytes = 10 * 1024 * 1024;
const maxPdfBytes = 50 * 1024 * 1024;

if (!jwtSecret || jwtSecret.length < 32) {
  throw new Error("JWT_SECRET is required and must be at least 32 characters.");
}
if (
  !process.env.ADMIN_BOOTSTRAP_PASSWORD ||
  process.env.ADMIN_BOOTSTRAP_PASSWORD.length < 8
) {
  throw new Error(
    "ADMIN_BOOTSTRAP_PASSWORD is required and must be at least 8 characters.",
  );
}

if (process.env.CLOUDINARY_URL) {
  cloudinary.config();
}

const SQL = await initSqlJs();
let database;

function persistDatabase() {
  if (databasePath === ":memory:") return;
  const resolvedPath = path.resolve(databasePath);
  fs.mkdirSync(path.dirname(resolvedPath), { recursive: true });
  fs.writeFileSync(resolvedPath, Buffer.from(database.export()));
}

function queryAll(sql, values = []) {
  const statement = database.prepare(sql);
  statement.bind(values);
  const rows = [];
  while (statement.step()) rows.push(statement.getAsObject());
  statement.free();
  return rows;
}

function queryOne(sql, values = []) {
  return queryAll(sql, values)[0] || null;
}

function execute(sql, values = []) {
  database.run(sql, values);
  persistDatabase();
  return database.exec("SELECT last_insert_rowid() AS id")[0]?.values[0]?.[0];
}

function publicUser(row) {
  return {
    id: Number(row.id),
    name: row.name,
    username: row.username,
    email: row.email || "",
    phone: row.phone || "",
    group: row.group_name || "",
    role: row.role,
    blocked: Boolean(row.blocked),
  };
}

function publicBook(row) {
  return {
    id: Number(row.id),
    title: row.title,
    author: row.author,
    category: row.category,
    description: row.description,
    copies: Number(row.copies),
    available: Number(row.available),
    cover: row.cover,
    pdfUrl: row.pdf_url || undefined,
    year: Number(row.year),
    qr: row.qr,
  };
}

function createHttpError(status, message) {
  const error = new Error(message);
  error.status = status;
  return error;
}

function requireAuth(req, res, next) {
  const authorization = req.headers.authorization || "";
  const token = authorization.startsWith("Bearer ")
    ? authorization.slice(7)
    : "";
  if (!token) return res.status(401).json({ message: "Требуется вход." });

  try {
    const payload = jwt.verify(token, jwtSecret);
    const user = queryOne("SELECT * FROM users WHERE id = ?", [payload.sub]);
    if (!user || user.blocked) {
      return res
        .status(401)
        .json({ message: "Пользователь не найден или заблокирован." });
    }
    req.auth = { id: Number(user.id), role: user.role };
    return next();
  } catch {
    return res.status(401).json({ message: "Сессия истекла. Войдите снова." });
  }
}

function requireAdmin(req, res, next) {
  if (req.auth?.role !== "ADMIN") {
    return res.status(403).json({ message: "Доступно только администратору." });
  }
  return next();
}

const allowedTypes = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "application/pdf",
]);
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: maxPdfBytes, files: 2 },
  fileFilter(_req, file, callback) {
    if (!allowedTypes.has(file.mimetype)) {
      callback(createHttpError(415, "Допустимы JPG, PNG, WebP и PDF файлы."));
      return;
    }
    callback(null, true);
  },
});

function validateFileSignature(file, kind) {
  const buffer = file.buffer;
  if (kind === "pdf") return buffer.subarray(0, 5).toString() === "%PDF-";
  if (file.mimetype === "image/jpeg") {
    return buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
  }
  if (file.mimetype === "image/png") {
    return buffer
      .subarray(0, 8)
      .equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]));
  }
  if (file.mimetype === "image/webp") {
    return (
      buffer.subarray(0, 4).toString() === "RIFF" &&
      buffer.subarray(8, 12).toString() === "WEBP"
    );
  }
  return false;
}

function uploadToCloudinary(file, options) {
  return new Promise((resolve, reject) => {
    cloudinary.uploader
      .upload_stream(options, (error, result) => {
        if (error) {
          reject(
            createHttpError(502, "Не удалось загрузить файл в Cloudinary."),
          );
          return;
        }
        if (!result?.secure_url || !result.public_id) {
          reject(createHttpError(502, "Cloudinary вернул неполный результат."));
          return;
        }
        resolve(result);
      })
      .end(file.buffer);
  });
}

async function removeCloudinaryAsset(publicId, resourceType) {
  if (!publicId) return;
  const result = await cloudinary.uploader.destroy(publicId, {
    resource_type: resourceType,
    invalidate: true,
  });
  if (result.result !== "ok" && result.result !== "not found") {
    throw createHttpError(502, "Не удалось удалить файл из Cloudinary.");
  }
}

function safeOriginalName(name) {
  return path
    .basename(name)
    .normalize("NFKD")
    .replace(/[^A-Za-z0-9._-]/g, "_")
    .slice(-100);
}

function initializeDatabase() {
  if (
    databasePath !== ":memory:" &&
    fs.existsSync(path.resolve(databasePath))
  ) {
    database = new SQL.Database(
      new Uint8Array(fs.readFileSync(path.resolve(databasePath))),
    );
  } else {
    database = new SQL.Database();
  }

  database.run(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      username TEXT NOT NULL UNIQUE,
      email TEXT UNIQUE,
      phone TEXT NOT NULL DEFAULT '',
      group_name TEXT NOT NULL DEFAULT '',
      role TEXT NOT NULL CHECK (role IN ('STUDENT', 'ADMIN')),
      password_hash TEXT NOT NULL,
      blocked INTEGER NOT NULL DEFAULT 0
    );
    CREATE TABLE IF NOT EXISTS books (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      author TEXT NOT NULL,
      category TEXT NOT NULL,
      description TEXT NOT NULL DEFAULT '',
      copies INTEGER NOT NULL,
      available INTEGER NOT NULL,
      cover TEXT NOT NULL,
      pdf_url TEXT,
      year INTEGER NOT NULL,
      qr TEXT NOT NULL UNIQUE,
      cover_public_id TEXT,
      pdf_public_id TEXT
    );
  `);

  const admin = queryOne("SELECT id FROM users WHERE username = ?", [
    "Admin_Kutman",
  ]);
  if (!admin) {
    const passwordHash = bcrypt.hashSync(
      process.env.ADMIN_BOOTSTRAP_PASSWORD,
      12,
    );
    database.run(
      `INSERT INTO users (name, username, email, phone, role, password_hash)
       VALUES (?, ?, ?, ?, 'ADMIN', ?)`,
      [
        "Главный администратор",
        "Admin_Kutman",
        "admin@library.test",
        "",
        passwordHash,
      ],
    );
  }

  const bookCount = queryOne("SELECT COUNT(*) AS count FROM books");
  if (Number(bookCount.count) === 0) {
    const seeds = [
      [
        "Мастер и Маргарита",
        "Михаил Булгаков",
        "Художественная литература",
        "Роман о любви, свободе, добре и зле, переплетающий реальность и фантастику.",
        8,
        3,
        "https://covers.openlibrary.org/b/id/8228691-L.jpg",
        1967,
        "T3-BOOK-001",
      ],
      [
        "Чистый код",
        "Роберт Мартин",
        "Программирование",
        "Практические принципы написания понятного и поддерживаемого программного кода.",
        5,
        2,
        "https://covers.openlibrary.org/b/id/10521270-L.jpg",
        2008,
        "T3-BOOK-002",
      ],
      [
        "Атомные привычки",
        "Джеймс Клир",
        "Саморазвитие",
        "Практическое руководство по формированию полезных привычек.",
        6,
        6,
        "https://covers.openlibrary.org/b/id/10958382-L.jpg",
        2018,
        "T3-BOOK-003",
      ],
      [
        "Гарри Поттер и философский камень",
        "Дж. К. Роулинг",
        "Фэнтези",
        "Первая история о юном волшебнике и его друзьях.",
        10,
        0,
        "https://covers.openlibrary.org/b/id/10521258-L.jpg",
        1997,
        "T3-BOOK-004",
      ],
    ];
    for (const seed of seeds) {
      database.run(
        `INSERT INTO books
          (title, author, category, description, copies, available, cover, year, qr)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        seed,
      );
    }
  }

  persistDatabase();
}

initializeDatabase();

const app = express();
app.use(cors({ origin: process.env.CLIENT_ORIGIN || "http://localhost:5173" }));
app.use(express.json({ limit: "1mb" }));

app.get("/api/health", (_req, res) => res.json({ status: "ok" }));

app.post("/api/auth/login", async (req, res) => {
  const identifier = String(req.body?.email || req.body?.username || "")
    .trim()
    .toLowerCase();
  const password = String(req.body?.password || "");
  const userRow = queryOne(
    `SELECT * FROM users WHERE lower(username) = ? OR lower(email) = ?`,
    [identifier, identifier],
  );
  if (
    !userRow ||
    userRow.blocked ||
    !(await bcrypt.compare(password, userRow.password_hash))
  ) {
    return res.status(401).json({ message: "Неверный логин или пароль." });
  }

  const user = publicUser(userRow);
  const token = jwt.sign({ sub: user.id, role: user.role }, jwtSecret, {
    expiresIn: "12h",
  });
  return res.json({ token, user });
});

app.post("/api/auth/register", async (req, res, next) => {
  try {
    const name = String(req.body?.name || "").trim();
    const email = String(req.body?.email || "")
      .trim()
      .toLowerCase();
    const phone = String(req.body?.phone || "").trim();
    const group = String(req.body?.group || "").trim();
    const password = String(req.body?.password || "");
    if (
      !name ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ||
      !/^\+?[0-9\s()-]{7,20}$/.test(phone) ||
      password.length < 8
    ) {
      throw createHttpError(
        400,
        "Проверьте ФИО, email, телефон и пароль (не менее 8 символов).",
      );
    }

    const passwordHash = await bcrypt.hash(password, 12);
    database.run(
      `INSERT INTO users (name, username, email, phone, group_name, role, password_hash)
       VALUES (?, ?, ?, ?, ?, 'STUDENT', ?)`,
      [name, email, email, phone, group, passwordHash],
    );
    persistDatabase();
    const id = Number(
      database.exec("SELECT last_insert_rowid()")[0].values[0][0],
    );
    const user = publicUser(queryOne("SELECT * FROM users WHERE id = ?", [id]));
    const token = jwt.sign({ sub: user.id, role: user.role }, jwtSecret, {
      expiresIn: "12h",
    });
    return res.status(201).json({ token, user });
  } catch (error) {
    return next(error);
  }
});

app.get("/api/books", (_req, res) => {
  const books = queryAll("SELECT * FROM books ORDER BY id").map(publicBook);
  return res.json(books);
});

app.get("/api/admin/users", requireAuth, requireAdmin, (_req, res) => {
  const users = queryAll("SELECT * FROM users ORDER BY id").map(publicUser);
  return res.json(users);
});

app.patch(
  "/api/admin/users/:id/block",
  requireAuth,
  requireAdmin,
  (req, res, next) => {
    try {
      const id = Number(req.params.id);
      if (id === req.auth.id) {
        throw createHttpError(400, "Нельзя заблокировать свой аккаунт.");
      }
      const user = queryOne("SELECT * FROM users WHERE id = ?", [id]);
      if (!user) throw createHttpError(404, "Пользователь не найден.");
      database.run("UPDATE users SET blocked = ? WHERE id = ?", [
        user.blocked ? 0 : 1,
        id,
      ]);
      persistDatabase();
      return res.json(
        publicUser(queryOne("SELECT * FROM users WHERE id = ?", [id])),
      );
    } catch (error) {
      return next(error);
    }
  },
);

app.delete(
  "/api/admin/users/:id",
  requireAuth,
  requireAdmin,
  (req, res, next) => {
    try {
      const id = Number(req.params.id);
      if (id === req.auth.id) {
        throw createHttpError(400, "Нельзя удалить собственный аккаунт.");
      }
      const user = queryOne("SELECT * FROM users WHERE id = ?", [id]);
      if (!user) throw createHttpError(404, "Пользователь не найден.");
      if (user.role === "ADMIN") {
        const remainingAdmins = queryOne(
          `SELECT COUNT(*) AS count FROM users
           WHERE role = 'ADMIN' AND blocked = 0 AND id != ?`,
          [id],
        );
        if (Number(remainingAdmins.count) === 0) {
          throw createHttpError(
            400,
            "Нельзя удалить последнего активного администратора.",
          );
        }
      }
      database.run("DELETE FROM users WHERE id = ?", [id]);
      persistDatabase();
      return res.status(204).end();
    } catch (error) {
      return next(error);
    }
  },
);

app.post(
  "/api/admin/users/admins",
  requireAuth,
  requireAdmin,
  async (req, res, next) => {
    try {
      const username = String(req.body?.username || "").trim();
      const name = String(req.body?.name || "").trim();
      const phone = String(req.body?.phone || "").trim();
      const password = String(req.body?.password || "");
      if (
        !/^Admin_[A-Za-z0-9_]+$/.test(username) ||
        !name ||
        !/^\+?[0-9\s()-]{7,20}$/.test(phone) ||
        password.length < 8
      ) {
        throw createHttpError(
          400,
          "Проверьте логин Admin_..., ФИО, телефон и пароль (не менее 8 символов).",
        );
      }

      const passwordHash = await bcrypt.hash(password, 12);
      database.run(
        `INSERT INTO users (name, username, phone, role, password_hash)
         VALUES (?, ?, ?, 'ADMIN', ?)`,
        [name, username, phone, passwordHash],
      );
      persistDatabase();
      const id = Number(
        database.exec("SELECT last_insert_rowid()")[0].values[0][0],
      );
      return res
        .status(201)
        .json(publicUser(queryOne("SELECT * FROM users WHERE id = ?", [id])));
    } catch (error) {
      return next(error);
    }
  },
);

app.post(
  "/api/admin/books",
  requireAuth,
  requireAdmin,
  upload.fields([
    { name: "cover", maxCount: 1 },
    { name: "pdf", maxCount: 1 },
  ]),
  async (req, res, next) => {
    const uploaded = [];
    try {
      const { title, author, category } = req.body;
      const description = String(req.body.description || "").trim();
      const year = Number(req.body.year);
      const copies = Number(req.body.copies);
      const cover = req.files?.cover?.[0];
      const pdf = req.files?.pdf?.[0];

      if (
        !String(title || "").trim() ||
        !String(author || "").trim() ||
        !String(category || "").trim() ||
        !Number.isInteger(year) ||
        year < 1 ||
        year > new Date().getFullYear() + 1 ||
        !Number.isInteger(copies) ||
        copies < 1 ||
        !cover ||
        !pdf
      ) {
        throw createHttpError(
          400,
          "Заполните данные книги и приложите обложку и PDF.",
        );
      }
      if (cover.size > maxImageBytes) {
        throw createHttpError(413, "Размер обложки не должен превышать 10 МБ.");
      }
      if (!validateFileSignature(cover, "cover")) {
        throw createHttpError(
          415,
          "Файл обложки не является JPG, PNG или WebP.",
        );
      }
      if (!validateFileSignature(pdf, "pdf")) {
        throw createHttpError(415, "Файл книги не является корректным PDF.");
      }
      if (!process.env.CLOUDINARY_URL) {
        throw createHttpError(
          503,
          "Для загрузки файлов настройте CLOUDINARY_URL в server/.env.",
        );
      }

      const coverAsset = await uploadToCloudinary(cover, {
        folder: "t3-library/covers",
        resource_type: "image",
        allowed_formats: ["jpg", "jpeg", "png", "webp"],
      });
      uploaded.push({ publicId: coverAsset.public_id, resourceType: "image" });

      const pdfAsset = await uploadToCloudinary(pdf, {
        folder: "t3-library/books",
        resource_type: "raw",
        public_id: `${randomUUID()}-${safeOriginalName(pdf.originalname)}`,
      });
      uploaded.push({ publicId: pdfAsset.public_id, resourceType: "raw" });

      const id = Number(
        execute(
          `INSERT INTO books
            (title, author, category, description, copies, available, cover,
             pdf_url, year, qr, cover_public_id, pdf_public_id)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            String(title).trim(),
            String(author).trim(),
            String(category).trim(),
            description,
            copies,
            copies,
            coverAsset.secure_url,
            pdfAsset.secure_url,
            year,
            `T3-BOOK-${randomUUID().slice(0, 8).toUpperCase()}`,
            coverAsset.public_id,
            pdfAsset.public_id,
          ],
        ),
      );
      const book = publicBook(
        queryOne("SELECT * FROM books WHERE id = ?", [id]),
      );
      return res.status(201).json(book);
    } catch (error) {
      for (const asset of uploaded) {
        try {
          await removeCloudinaryAsset(asset.publicId, asset.resourceType);
        } catch (cleanupError) {
          console.error(
            "Cloudinary cleanup failed after book upload error.",
            cleanupError,
          );
        }
      }
      return next(error);
    }
  },
);

app.delete(
  "/api/admin/books/:id",
  requireAuth,
  requireAdmin,
  async (req, res, next) => {
    try {
      const id = Number(req.params.id);
      const book = queryOne("SELECT * FROM books WHERE id = ?", [id]);
      if (!book) throw createHttpError(404, "Книга не найдена.");

      await removeCloudinaryAsset(book.cover_public_id, "image");
      await removeCloudinaryAsset(book.pdf_public_id, "raw");
      database.run("DELETE FROM books WHERE id = ?", [id]);
      persistDatabase();
      return res.status(204).end();
    } catch (error) {
      return next(error);
    }
  },
);

app.use((error, _req, res, _next) => {
  const status =
    error instanceof multer.MulterError
      ? error.code === "LIMIT_FILE_SIZE"
        ? 413
        : 400
      : error.status ||
        (error.message?.includes("UNIQUE constraint") ? 409 : 500);
  const message =
    error instanceof multer.MulterError
      ? "Файл слишком большой или количество файлов неверно."
      : status === 409
        ? "Такое имя пользователя или email уже зарегистрированы."
        : status === 500
          ? "Внутренняя ошибка сервера."
          : error.message;
  if (status === 500) console.error(error);
  return res.status(status).json({ message });
});

app.listen(port, () => {
  console.log(`Library API listening on http://localhost:${port}`);
});
