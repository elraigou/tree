import type { Metadata } from "next";
import "@fontsource/press-start-2p/latin.css";
import "@fontsource/press-start-2p/cyrillic.css";
import "@fontsource/ibm-plex-mono/latin-500.css";
import "@fontsource/ibm-plex-mono/cyrillic-500.css";
import "./globals.css";
export const metadata: Metadata = {
  title: "Digital Task Tree",
  description: "Интерактивное дерево задач",
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ru">
      <body>{children}</body>
    </html>
  );
}
