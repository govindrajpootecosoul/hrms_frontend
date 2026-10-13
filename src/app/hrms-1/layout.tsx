import type { Metadata } from "next";
import { AuthProvider } from "@/lib/hrms-1/auth";

export const metadata: Metadata = {
  title: "HRMS Portal - Vectorlytics",
  description: "Human Resource Management System",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" style={{ ['--font-plus-jakarta' as string]: "'Plus Jakarta Sans', system-ui, sans-serif" }}>
      <body style={{ fontFamily: "var(--font-plus-jakarta), system-ui, sans-serif" }}>
        <AuthProvider>{children}</AuthProvider>
      </body>
    </html>
  );
}
