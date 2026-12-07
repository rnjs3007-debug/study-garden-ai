import { SupportPage } from "@/components/support-page";
export const dynamic = "force-dynamic";
export default async function Page({ searchParams }: { searchParams: Promise<{ page?: string | string[] }> }) { return <SupportPage admin page={(await searchParams).page} />; }
