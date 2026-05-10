import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'Fechon Tracker — Inventory Management System',
  description: 'Web-based inventory management system for Fechon Engineering Company Limited',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="h-full antialiased">
      <body className="min-h-full flex flex-col">{children}</body>
    </html>
  );
}
