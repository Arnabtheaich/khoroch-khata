import type { Metadata } from "next";
import { Hind_Siliguri } from "next/font/google";
import "./globals.css";

const hindSiliguri = Hind_Siliguri({
  subsets: ["bengali", "latin"],
  weight: ["300", "400", "500", "600", "700"],
  variable: "--font-hind-siliguri",
  display: "swap",
});

export const metadata: Metadata = {
  title: "খরচখাতা — দৈনিক খরচ ট্র্যাকার",
  description:
    "প্রতিদিনের খরচ সহজে লিখে রাখুন, মাস শেষে পুরো হিসাব দেখুন। প্রত্যেকের হিসাব আলাদা ও সুরক্ষিত।",
};

// Runs before first paint so the saved/system theme applies without a flash.
const themeInitScript = `(function(){try{var t=localStorage.getItem("daily-expense-tracker:theme");if(t!=="light"&&t!=="dark"){t=window.matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light";}document.documentElement.dataset.theme=t;}catch(e){document.documentElement.dataset.theme="light";}})();`;

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="bn" suppressHydrationWarning>
      <body className={hindSiliguri.variable}>
        <script dangerouslySetInnerHTML={{ __html: themeInitScript }} />
        {children}
      </body>
    </html>
  );
}
