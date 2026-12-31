import type { Metadata } from "next";
import { Deleter } from "@/components/deleter";
export const metadata: Metadata = { title: "delete a photocard", robots: { index: false, follow: false }, referrer: "no-referrer" };
export default async function Page({ params }: { params: Promise<{ id: string }> }) { return <Deleter id={(await params).id} />; }
