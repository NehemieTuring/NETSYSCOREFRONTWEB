import type { Metadata, Viewport } from "next";
import { Geist } from "next/font/google";
import { SiteHeader } from "@/components/SiteHeader";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "NETSYSCORE",
  description: "Signalement sécurisé en milieu scolaire et universitaire",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="fr" className={`${geistSans.variable} h-full antialiased`}>
      <body>
        <a className="skip-link" href="#contenu">
          Aller au contenu
        </a>
        <SiteHeader />
        <main id="contenu" className="page-wrap">
          {children}
        </main>
        <footer className="site-footer">
          <div className="site-footer-inner">
            NETSYSCORE ne remplace pas les secours. En cas de danger immédiat, ouvrez la page Urgence
            ou appelez le 117.
          </div>
        </footer>
      </body>
    </html>
  );
}
