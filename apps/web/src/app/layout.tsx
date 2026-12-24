import "./r12.css";
import "./style.css";
import localFont from "next/font/local";
const rethink = localFont({
  src: "../../public/fonts/RethinkSans.ttf",
  weight: "400 800",
  variable: "--font-rethink",
});
const instrument = localFont({
  src: "../../public/fonts/InstrumentSerif-Italic.ttf",
  weight: "400",
  style: "italic",
  variable: "--font-instrument",
  adjustFontFallback: "Times New Roman",
});
export const metadata = {
  title: "The Journal Lab Cloud",
  manifest: "/manifest.webmanifest",
  icons: { icon: "/journal-lab.svg", apple: "/icon-192.png" },
};
export const viewport = { themeColor: "#142326", viewportFit: "cover" };
export default function Root({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={rethink.variable + " " + instrument.variable}>
      <body className="min-h-screen font-sans antialiased">{children}</body>
    </html>
  );
}
