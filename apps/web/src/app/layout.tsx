import "./style.css";
export const metadata = {
  title: "The Journal Lab Cloud",
  manifest: "/manifest.webmanifest",
  icons: { icon: "/journal-lab.svg", apple: "/icon-192.png" },
};
export const viewport = { themeColor: "#142326", viewportFit: "cover" };
export default function Root({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
