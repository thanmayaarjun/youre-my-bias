import type { Metadata, Viewport } from "next";
import "@fontsource-variable/lexend/wght.css";
import "@fontsource-variable/lexend-exa/wght.css";
import "@fontsource/nanum-pen-script/400.css";
import "./globals.css";

const site = process.env.NEXT_PUBLIC_SITE_URL || (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : "http://localhost:3000");
const description = "turn a friend into a photocard, decorate the toploader, and send it as a link.";

export const metadata: Metadata = {
  metadataBase: new URL(site),
  title: "you're my bias",
  description,
  openGraph: { title: "you're my bias", description, type: "website", images: [{ url: "/og-mailer.png", width: 1200, height: 630, alt: "a sealed holographic bubble mailer" }] },
  twitter: { card: "summary_large_image", title: "you're my bias", description, images: ["/og-mailer.png"] },
};
export const viewport: Viewport = { width: "device-width", initialScale: 1, viewportFit: "cover", themeColor: "#05020f" };

export default function Layout({ children }: { children: React.ReactNode }) {
  return <html lang="en"><body>{children}</body></html>;
}
