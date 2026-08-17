import type { Metadata } from "next";
import "./globals.css";
import { SettingsProvider } from "@/components/SettingsContext";
import { WindowProvider } from "@/components/WindowContext";
import WindowManager from "@/components/WindowManager";
import ConditionalMenuBar from "@/components/ConditionalMenuBar";
import MinimizedWindowsBar from "@/components/MinimizedWindowsBar";

export const metadata: Metadata = {
  title: "File Manager Dashboard",
  description: "Personal File Management Dashboard",
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body className="font-sans antialiased" suppressHydrationWarning>
        <SettingsProvider>
          <WindowProvider>
            <ConditionalMenuBar />
            {children}
            <WindowManager />
            <MinimizedWindowsBar />
          </WindowProvider>
        </SettingsProvider>
      </body>
    </html>
  );
}
