import type { Metadata } from "next";
import { Inter } from "next/font/google";
import "./globals.css";
import { AppProvider } from "@/components/layout/AppProvider";
import { Navbar } from "@/components/layout/Navbar";
import { Footer } from "@/components/layout/Footer";
import { getCurrentUser } from "@/lib/auth/session";

const inter = Inter({ subsets: ["latin"], display: "swap" });

export const metadata: Metadata = {
  title: "Laligadevity — Sistema de Predicciones de La Liga",
  description:
    "Plataforma gratuita para predecir las 38 jornadas de La Liga con estadísticas reales, consenso comunitario, ligas privadas e insignias. Sin apuestas.",
};

export default async function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  let user = null;
  if (process.env.DATABASE_URL) {
    try {
      user = await getCurrentUser();
    } catch {
      user = null;
    }
  }

  return (
    <html lang="es" suppressHydrationWarning className={inter.className}>
      <body className="pitch-backdrop flex min-h-screen flex-col antialiased">
        <AppProvider initialUser={user}>
          <Navbar />
          <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
            {children}
          </main>
          <Footer />
        </AppProvider>
      </body>
    </html>
  );
}
