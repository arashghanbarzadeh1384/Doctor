"use client";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useState } from "react";
import { ToastContainer } from "react-toastify";
import { TenantProvider } from "@/lib/tenant-context";
import { toastContainerProps } from "@/lib/toast-config";

export function AppProviders({ children }: { children: React.ReactNode }) {
  const [queryClient] = useState(() => new QueryClient());

  return (
    <QueryClientProvider client={queryClient}>
      <TenantProvider>
        {children}
        <ToastContainer {...toastContainerProps} />
      </TenantProvider>
    </QueryClientProvider>
  );
}
