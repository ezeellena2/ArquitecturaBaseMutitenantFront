import { lazy, Suspense, type ReactNode } from "react";

const BusinessLayout = lazy(() => import("./BusinessLayout").then((module) => ({ default: module.BusinessLayout })));
const PersonalLayout = lazy(() => import("./PersonalLayout").then((module) => ({ default: module.PersonalLayout })));
const PlatformLayout = lazy(() => import("./PlatformLayout").then((module) => ({ default: module.PlatformLayout })));

/** Marcos privados bajo demanda para no cargar la navegación privada en la portada y páginas públicas. */
export function LazyBusinessLayout({ children }: { children?: ReactNode }) {
  return <Suspense fallback={null}><BusinessLayout>{children}</BusinessLayout></Suspense>;
}

export function LazyPersonalLayout({ children }: { children?: ReactNode }) {
  return <Suspense fallback={null}><PersonalLayout>{children}</PersonalLayout></Suspense>;
}

export function LazyPlatformLayout({ children }: { children?: ReactNode }) {
  return <Suspense fallback={null}><PlatformLayout>{children}</PlatformLayout></Suspense>;
}
