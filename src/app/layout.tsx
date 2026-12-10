import type { Metadata } from "next";
import { Toaster } from "sonner";
import "./globals.css";

export const metadata: Metadata = {
  title: "Daily Weather & AQI | Local Forecast",
  description: "Real-time local weather, air quality index, and 3-day forecast.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className="h-full antialiased">
      <body className="min-h-full flex flex-col bg-black text-white">
        {children}
        <Toaster position="top-center" richColors />
      </body>
    </html>
  );
}
