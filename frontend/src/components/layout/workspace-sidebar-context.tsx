"use client";

import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import { usePathname } from "next/navigation";

interface WorkspaceSidebarContextValue {
  isOpen: boolean;
  open: () => void;
  close: () => void;
  toggle: () => void;
}

const WorkspaceSidebarContext = createContext<WorkspaceSidebarContextValue | null>(null);

export function WorkspaceSidebarProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const [isOpen, setIsOpen] = useState(false);
  const pathname = usePathname();

  const open = useCallback(() => setIsOpen(true), []);
  const close = useCallback(() => setIsOpen(false), []);
  const toggle = useCallback(() => setIsOpen((prev) => !prev), []);

  // Tự đóng drawer khi điều hướng sang trang khác trên mobile
  useEffect(() => {
    setIsOpen(false);
  }, [pathname]);

  return (
    <WorkspaceSidebarContext.Provider value={{ isOpen, open, close, toggle }}>
      {children}
    </WorkspaceSidebarContext.Provider>
  );
}

export function useWorkspaceSidebar(): WorkspaceSidebarContextValue {
  const ctx = useContext(WorkspaceSidebarContext);
  if (!ctx) {
    return {
      isOpen: false,
      open: () => {},
      close: () => {},
      toggle: () => {},
    };
  }
  return ctx;
}
