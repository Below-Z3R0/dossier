import type { Metadata } from "next";
import {
  domAnimation,
  LazyMotion,
  ThemeSwitcher,
} from "@/components/client-components";
import { ThemeProvider } from "@/components/hooks/themeProvider";
import "./globals.css";

export const metadata: Metadata = {
  title: "Dossier",
  description:
    "Visor de documentos JSON: encabezado, filtros declarativos, búsqueda y fichas.",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html
      lang="es"
      className="h-full antialiased scroll-smooth scrollbar-gutter-stable"
      suppressHydrationWarning
    >
      <body className="min-h-full text-[18px] leading-[145%] tracking-[0.18px] text-foreground bg-background font-display">
        <ThemeProvider
          attribute="class"
          defaultTheme="rosepine-dark"
          enableSystem={false}
          themes={["light", "dark", "rosepine-dark", "rosepine-light"]}
          disableTransitionOnChange
        >
          <LazyMotion features={domAnimation} strict>
            <div className="mx-auto flex max-w-4xl justify-end px-4 pt-4">
              <ThemeSwitcher />
            </div>
            {children}
          </LazyMotion>
        </ThemeProvider>
      </body>
    </html>
  );
}
