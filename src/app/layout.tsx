import type { Metadata } from "next";
import { Geist } from "next/font/google";
import { cn } from "@/lib/utils";
import "./globals.css";

const geist = Geist({
  subsets: ["latin"],
  variable: "--font-geist-sans",
});

export const metadata: Metadata = {
  title: {
    default: "FINPLUS",
    template: "%s | FINPLUS",
  },
  description:
    "Plataforma de diagnóstico económico-financeiro para micro e pequenas empresas.",
  applicationName: "FINPLUS",
  metadataBase: new URL(
    process.env.BETTER_AUTH_URL ?? "http://localhost:3000"
  ),
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="pt-AO" className={cn("font-sans", geist.variable)}>
      <body>{children}</body>
    </html>
  );
}