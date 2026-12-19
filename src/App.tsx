import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { AuthProvider } from "./store/AuthContext";
import { LibraryProvider } from "./store/LibraryContext";
import Shell from "./layouts/Shell";
import { RequireAuth, RequireAdmin, GuestOnly } from "./routes/Guards";
import {
  Home,
  Catalog,
  BookDetails,
  QRBook,
  Login,
  ReadBook,
  Profile,
  AdminDashboard,
  AdminBooks,
  AdminCategories,
  AdminStudents,
  AdminLoans,
  AdminDebts,
  Scan,
  ErrorPage,
} from "./pages/Pages";
import { ToastContainer } from "react-toastify";
import "react-toastify/dist/ReactToastify.css";
import "./styles.css";
export default function App() {
  return (
    <LibraryProvider>
      <AuthProvider>
        <BrowserRouter>
          <Routes>
            <Route element={<Shell />}>
              <Route index element={<Home />} />
              <Route path="books" element={<Catalog />} />
              <Route path="books/:id" element={<BookDetails />} />
              <Route path="books/qr/:code" element={<QRBook />} />
              <Route path="403" element={<ErrorPage code={403} />} />
              <Route path="404" element={<ErrorPage code={404} />} />
              <Route element={<GuestOnly />}>
                <Route path="login" element={<Login />} />
              </Route>
              <Route element={<RequireAuth />}>
                <Route path="profile" element={<Profile />} />
                <Route path="books/:id/read" element={<ReadBook />} />
                <Route path="scan" element={<Scan />} />
              </Route>
              <Route element={<RequireAdmin />}>
                <Route path="admin" element={<AdminDashboard />} />
                <Route path="admin/books" element={<AdminBooks />} />
                <Route path="admin/categories" element={<AdminCategories />} />
                <Route path="admin/students" element={<AdminStudents />} />
                <Route path="admin/loans" element={<AdminLoans />} />
                <Route path="admin/debts" element={<AdminDebts />} />
              </Route>
              <Route path="*" element={<ErrorPage code={404} />} />
            </Route>
          </Routes>
          <ToastContainer position="bottom-right" />
        </BrowserRouter>
      </AuthProvider>
    </LibraryProvider>
  );
}
