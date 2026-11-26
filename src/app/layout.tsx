import "./globals.css";
import type { ReactNode } from "react";
import MarcoApp from "@/components/MarcoApp";

export const metadata = { title: "SIGCAT · Barbería El Catrín" };

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="es">
      <body>
        <MarcoApp>{children}</MarcoApp>
      </body>
    </html>
  );
}