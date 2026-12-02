import type { Metadata } from "next";
import { VerifyReceiptView } from "@/components/pos/verify-receipt-view";

export const metadata: Metadata = {
  title: "Verify receipt · Colossal Hub",
  robots: { index: false, follow: false }, // receipts are private-by-token
};

export default async function VerifyReceiptPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  return <VerifyReceiptView token={token} />;
}
