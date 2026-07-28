import type { Metadata } from "next";
import { Inter } from "next/font/google";
import "./globals.css";
import { getServerSession } from "next-auth/next";
import 'svgmap/dist/svgMap.min.css';
import SessionProvider from "@/utils/SessionProvider";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import Providers from "@/Providers";
import SessionTimeoutWrapper from "@/components/SessionTimeoutWrapper";
import PremiumNavigationLoader from "@/components/PremiumNavigationLoader";
import WhatsAppSupport from "@/components/WhatsAppSupport";

const inter = Inter({ subsets: ["latin"] });

export const metadata: Metadata = {
  title: "StoreTechno | Électronique et technologie",
  description: "Découvrez les produits électroniques et technologiques de StoreTechno.",
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const session = await getServerSession();
  return (
    <html lang="en" data-theme="light">
      <body className={inter.className}>
        <SessionProvider session={session}>
          <PremiumNavigationLoader />
          <SessionTimeoutWrapper />
          <Header />
          <Providers>
            {children}
          </Providers>
          <Footer />
          <WhatsAppSupport />
        </SessionProvider>
      </body>
    </html>
  );
}
