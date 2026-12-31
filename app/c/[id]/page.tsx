import type { Metadata } from "next";
import { Opener } from "@/components/opener";

// the preview is the same sealed mailer for every card. no name, no photo, nothing about who it's for.
const title = "you're my bias. open this ♡", description = "someone sent you a photocard.";
const image = { url: "/og-mailer.png", width: 1200, height: 630, alt: "a sealed holographic bubble mailer" };
export const metadata: Metadata = {
  title, description,
  robots: { index: false, follow: false, noarchive: true, noimageindex: true, nosnippet: true },
  referrer: "no-referrer",
  openGraph: { title, description, type: "website", images: [image] },
  twitter: { card: "summary_large_image", title, description, images: [image.url] },
};
export default async function Page({ params }: { params: Promise<{ id: string }> }) { return <Opener id={(await params).id} />; }
