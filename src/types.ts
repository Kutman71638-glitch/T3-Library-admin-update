export type Role = "GUEST" | "STUDENT" | "ADMIN";
export interface User {
  id: number;
  name: string;
  email: string;
  role: Role;
  username?: string;
  phone?: string;
  group?: string;
  blocked?: boolean;
}
export interface Book {
  id: number;
  title: string;
  author: string;
  category: string;
  description: string;
  copies: number;
  available: number;
  cover: string;
  pdfUrl?: string;
  year: number;
  qr: string;
}
export interface Loan {
  id: number;
  bookId: number;
  studentId: number;
  issuedAt: string;
  dueAt: string;
  returned: boolean;
  fine: number;
  paid: boolean;
  paidAt?: string;
  paymentMethod?: "cash";
}
