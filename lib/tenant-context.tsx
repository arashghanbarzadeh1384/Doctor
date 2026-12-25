"use client";

import {
  createContext,
  useContext,
  useMemo,
  useEffect,
  useState,
  ReactNode
} from "react";

type TenantRole =
  | "SUPER_ADMIN"
  | "DOCTOR"
  | "CLINIC_OWNER"
  | "RECEPTIONIST"
  | "ACCOUNTANT"
  | "PATIENT";

export type TenantContextValue = {
  tenantId: string | null;
  userRole: TenantRole | null;
  userId: string | null;
  isLoading: boolean;
  refresh: () => Promise<void>;
};

const defaultTenantContext: TenantContextValue = {
  tenantId: null,
  userRole: null,
  userId: null,
  isLoading: true,
  refresh: async () => {}
};

export const TenantContext = createContext<TenantContextValue>(defaultTenantContext);

export function TenantProvider({ children }: { children: ReactNode }) {
  const [tenantId, setTenantId] = useState<string | null>(null);
  const [userRole, setUserRole] = useState<TenantRole | null>(null);
  const [userId, setUserId] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  const refresh = async () => {
    setIsLoading(true);
    try {
      const response = await fetch("/api/auth/me", { cache: "no-store" });
      if (!response.ok) {
        setTenantId(null);
        setUserRole(null);
        setUserId(null);
        return;
      }
      const data = await response.json();
      setTenantId(data.tenantId || null);
      setUserRole((data.role as TenantRole) || null);
      setUserId(data.userId || null);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    void refresh();
  }, []);

  const value = useMemo(
    () => ({
      tenantId,
      userRole,
      userId,
      isLoading,
      refresh
    }),
    [tenantId, userRole, userId, isLoading, refresh]
  );

  return <TenantContext.Provider value={value}>{children}</TenantContext.Provider>;
}

export const useTenant = () => useContext(TenantContext);
