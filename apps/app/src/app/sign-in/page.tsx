import { redirect } from "next/navigation";
import { accountAuthUrl } from "@/lib/auth-return";

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

// Quincestone Account owns authentication. The shared .quincestone.com session
// cookie brings the person back to Business OS signed in.
export default async function Page({ searchParams }: Props) {
  const next = (await searchParams).next;
  redirect(accountAuthUrl(typeof next === "string" ? next : null, "sign-in"));
}
