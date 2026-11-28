import type { Metadata } from "next";
import Link from "next/link";
import { Geist_Mono, Source_Sans_3, Source_Serif_4 } from "next/font/google";
import "./globals.css";
import { Suspense } from "react";
import { Intestazione } from "./intestazione";
import { MenuUtente } from "./menu-utente";
import { ProviderAuth } from "./provider-auth";

const sourceSans = Source_Sans_3({
  variable: "--font-source-sans",
  subsets: ["latin"],
});

const sourceSerif = Source_Serif_4({
  variable: "--font-source-serif",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Monitoraggio normativa ESG",
  description: "Monitoraggio della normativa di sostenibilità UE e Italia",
};

const logo = (
  <Link href="/" className="text-lg font-bold text-primary">
    <span aria-hidden className="text-arancio">(</span>
    Monitoraggio ESG
    <span aria-hidden className="text-arancio">)</span>
  </Link>
);

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="it"
      className={`${sourceSans.variable} ${sourceSerif.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">
        <ProviderAuth>
          {/* usePathname() va dentro un Suspense: finché il percorso non è noto si mostra il logo. */}
          <Suspense fallback={<header className="flex items-center gap-4 border-b px-6 py-3">{logo}</header>}>
            <Intestazione>
              {logo}
              <Suspense>
                <MenuUtente />
              </Suspense>
            </Intestazione>
          </Suspense>
          <main className="flex-1 px-6 py-6">{children}</main>
        </ProviderAuth>
      </body>
    </html>
  );
}
