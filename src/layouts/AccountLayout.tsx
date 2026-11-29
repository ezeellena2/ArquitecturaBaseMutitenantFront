import type { ReactNode } from "react";
import { useAccess } from "@/tenancy/useAccess";
import { LazyBusinessLayout, LazyPersonalLayout, LazyPlatformLayout } from "./lazyLayouts";

export function AccountLayout({ children }: { children?: ReactNode }) {
  const { access } = useAccess();
  if (access === "platform") return <LazyPlatformLayout>{children}</LazyPlatformLayout>;
  if (access === "business") return <LazyBusinessLayout>{children}</LazyBusinessLayout>;
  return <LazyPersonalLayout>{children}</LazyPersonalLayout>;
}
