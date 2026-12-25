import { Suspense } from "react";
import { PurchaseRequestForm } from "@/components/auth/purchase-request-form";

export default function RegisterPage() {
  return <Suspense fallback={<main className="min-h-screen" />}><PurchaseRequestForm /></Suspense>;
}
