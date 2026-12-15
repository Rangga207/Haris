import type { Metadata } from "next";
import { Manrope, Instrument_Serif } from "next/font/google";
import "./globals.css";
import { ToastProvider } from "@/components/ui/toast";

const manrope = Manrope({
  subsets: ["latin"],
  variable: "--font-manrope",
  display: "swap",
});

const instrumentSerif = Instrument_Serif({
  subsets: ["latin"],
  weight: "400",
  style: ["normal", "italic"],
  variable: "--font-serif",
  display: "swap",
});

export const metadata: Metadata = {
  title: "CampusFix — Campus Facilities & Service Request Operations",
  description:
    "Institutional facility complaint, maintenance dispatch, and service request platform for Campus Facilities Unit.",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className={`${manrope.variable} ${instrumentSerif.variable}`}>
      <body className="min-h-screen bg-ivory text-ink font-sans antialiased selection:bg-stone/35 selection:text-espresso">
        <a
          href="#main-content"
          className="visually-hidden fixed top-3 left-3 z-[100] rounded bg-espresso px-4 py-2 text-xs font-semibold text-paper shadow-md"
        >
          Skip to main content
        </a>
        <ToastProvider>{children}</ToastProvider>
      </body>
    </html>
  );
}
