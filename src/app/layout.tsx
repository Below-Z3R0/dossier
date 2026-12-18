import type { Metadata } from "next";
import { domAnimation, LazyMotion } from "@/components/animations/Animations";
import { ThemeSwitcher } from "@/components/components";
import { ThemeProvider } from "@/components/hooks/themeProvider";
import "./globals.css";

export const metadata: Metadata = {
  title: "Dossier",
  description:
    "Visor de documentos JSON: encabezado, filtros declarativos, búsqueda y fichas.",
};

const ANTI_FOUC_SCRIPT = `(function(){try{var k=localStorage.getItem('theme');var c=document.documentElement;var v=['light','dark','rosepine-dark','rosepine-light'];if(k&&v.indexOf(k)>-1){c.classList.remove.apply(c.classList,v);c.classList.add(k);}else{var d=window.matchMedia('(prefers-color-scheme: dark)').matches;c.classList.add(d?'dark':'light');}}catch(e){}})();`;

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
      <head>
        <script dangerouslySetInnerHTML={{ __html: ANTI_FOUC_SCRIPT }} />
      </head>
      <body className="min-h-full text-[18px] leading-[145%] tracking-[0.18px] text-foreground bg-background font-display">
        <ThemeProvider
          attribute="class"
          defaultTheme="system"
          enableSystem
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
