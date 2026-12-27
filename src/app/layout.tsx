import type { Metadata, Viewport } from "next";
import { Plus_Jakarta_Sans, JetBrains_Mono } from "next/font/google";
import "./globals.css";
import { Providers } from "@/components/Providers";
import { FirstVisitPreloader } from "@/components/FirstVisitPreloader";

const jakarta = Plus_Jakarta_Sans({
  variable: "--font-sans",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
});

const jetbrains = JetBrains_Mono({
  variable: "--font-mono",
  subsets: ["latin"],
  weight: ["400", "500", "600"],
});

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#ffffff" },
    { media: "(prefers-color-scheme: dark)", color: "#09090b" },
  ],
};

export const metadata: Metadata = {
  metadataBase: new URL(
    process.env.NEXT_PUBLIC_SITE_URL || "https://portal.mxhl.in"
  ),
  title: "The Portal | Campus Community",
  description:
    "Campus community and forum for JMIT students, departments, batches, and clubs.",
  icons: {
    icon: [{ url: "/icon-192.png", type: "image/png" }],
    shortcut: "/icon-192.png",
    apple: [
      { url: "/apple-touch-icon.png?v=2", sizes: "180x180", type: "image/png" },
    ],
  },
  appleWebApp: {
    capable: true,
    title: "The Portal",
    statusBarStyle: "default",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${jakarta.variable} ${jetbrains.variable} h-full antialiased`}
      suppressHydrationWarning
    >
      <head>
        <link
          rel="apple-touch-icon"
          sizes="180x180"
          href="/apple-touch-icon.png?v=2"
        />
        <link
          rel="apple-touch-icon-precomposed"
          sizes="180x180"
          href="/apple-touch-icon.png?v=2"
        />
        <script
          dangerouslySetInnerHTML={{
            __html: `try{if(!sessionStorage.getItem("the-portal-visited")){document.documentElement.setAttribute("data-first-visit","1")}var t=localStorage.getItem("the-portal-theme");var p=t==="light"||t==="dark"?t:"system";var d=p==="dark"||(p==="system"&&window.matchMedia("(prefers-color-scheme: dark)").matches);document.documentElement.classList.toggle("dark",d);document.documentElement.setAttribute("data-theme-pref",p);document.documentElement.style.colorScheme=d?"dark":"light";var c=d?"#09090b":"#ffffff";var ms=document.querySelectorAll('meta[name="theme-color"]');for(var i=0;i<ms.length;i++){ms[i].setAttribute("content",c)}}catch(e){}`,
          }}
        />
      </head>
      <body className="min-h-full bg-white font-sans text-[#111111] selection:bg-[#d1b0b3]/35 selection:text-[#111111] dark:bg-zinc-950 dark:text-zinc-100 dark:selection:bg-[#5c8a73]/40 dark:selection:text-zinc-50">
        <Providers>
          <FirstVisitPreloader />
          {children}
        </Providers>
      </body>
    </html>
  );
}
