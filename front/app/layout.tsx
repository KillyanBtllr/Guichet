import "@fontsource-variable/anybody/wdth.css";
import "@fontsource-variable/schibsted-grotesk/index.css";
import type { Metadata, Viewport } from "next";
import Link from "next/link";
import { Animations } from "@/components/Animations";
import "./globals.css";
import s from "./layout.module.css";

export const metadata: Metadata = {
  title: { default: "Guichet, la billetterie du spectacle vivant", template: "%s | Guichet" },
  description: "Concerts, théâtre, danse, humour, opéra et jeune public : choisissez vos places et réservez sans compte.",
};

export const viewport: Viewport = { themeColor: "#000000" };

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="fr">
      <body>
        <header className={s.entete}>
          <Link href="/" className={s.marque}>Guichet</Link>
          <nav className={s.liens} aria-label="Navigation principale">
            <Link href="/#programme">Programme</Link>
            <Link href="/reservations">Ma réservation</Link>
          </nav>
        </header>
        <Animations>
          <main>{children}</main>
        </Animations>
        <footer className={s.pied}>
          <p>Guichet est une démonstration : artistes, spectacles et salles sont fictifs.</p>
        </footer>
      </body>
    </html>
  );
}
