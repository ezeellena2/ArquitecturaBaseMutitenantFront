import type { ReactNode } from "react";

export function AuthEyebrow({ children }: { children: ReactNode }) {
  return <div className="mb-2 flex items-center gap-2 text-[0.8125rem] font-semibold text-[var(--marca-tx)]">
    <span aria-hidden="true" className="h-[0.1875rem] w-5 shrink-0 rounded-full bg-[var(--marca)]" />
    {children}
  </div>;
}
