import "./globals.css";
import type { Metadata } from "next";
import { SessionProvider } from "@/lib/session";
import Header from "@/components/Header";
import Footer from "@/components/Footer";

export const metadata: Metadata = {
  title: { default: "QlickStarter", template: "%s · QlickStarter" },
  description: "Connect. Learn. Innovate. Collaborate. Grow. QlickStarter connects alumni, entrepreneurs, industry professionals and emerging talent to discover opportunities, build AI skills and turn ideas into outcomes.",
  icons: { icon: "/icon.svg" },
  openGraph: { title: "QlickStarter", description: "Great connections. Greater possibilities.", type: "website" },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link href="https://fonts.googleapis.com/css2?family=Manrope:wght@400;500;600;700;800&display=swap" rel="stylesheet" />
      </head>
      <body>
        <SessionProvider>
          <a href="#main" className="skip">Skip to content</a>
          <Header />
          <main id="main">{children}</main>
          <Footer />
        </SessionProvider>
      </body>
    </html>
  );
}
