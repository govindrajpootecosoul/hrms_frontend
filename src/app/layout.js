import "./globals.css";
import { AuthProvider } from "@/lib/context/AuthContext";
import { CompanyProvider } from "@/lib/context/CompanyContext";
import ToastProvider from "@/components/common/Toast";

export const metadata = {
  title: "HRMS & Asset Tracker",
  description: "Modern HRMS and Asset Tracker application",
  icons: {
    icon: '/VectorAIStudioWhite.svg',
  },
};

export default function RootLayout({ children }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700&display=swap"
        />
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=Material+Symbols+Outlined:opsz,wght,FILL,GRAD@20..48,100..700,0..1,-50..200"
        />
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=Material+Symbols+Rounded:opsz,wght,FILL,GRAD@20..48,100..700,0..1,-50..200"
        />
      </head>
      <body
        className="antialiased"
        style={{
          // Avoid next/font/google — Turbopack build breaks on extensionless gstatic URLs.
          ['--font-geist-sans']: "'Plus Jakarta Sans', system-ui, sans-serif",
          ['--font-geist-mono']: "ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace",
        }}
        suppressHydrationWarning
      >
        <AuthProvider>
          <CompanyProvider>
            <ToastProvider>
              {children}
            </ToastProvider>
          </CompanyProvider>
        </AuthProvider>
      </body>
    </html>
  );
}
