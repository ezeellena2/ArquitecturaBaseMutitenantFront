import { ArrowRight } from "lucide-react";
import { useCurrentUser } from "@/auth/useCurrentUser";
import { activeOrganization } from "@/tenancy/access";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import type { MeResponse } from "@/shared/api/types";
import { initials } from "@/shared/lib/initials";
import { useAppChrome } from "@/shared/ui/app/AppChrome";
import { Button } from "@/shared/ui/button";
import { FormError } from "@/shared/ui/FormError";
import { Picker } from "@/shared/ui/Picker";
import { BuildingIcon, UserIcon } from "@/shared/ui/icons";
import { useSwitchAccess } from "@/tenancy/useSwitchAccess";

/// Un link del otro acceso (tableros Otro-Acceso y Otro-Acceso-Persona, con sus M-*): quien está como persona abre un link
/// de una empresa, o al revés. En lugar de mandarlo al inicio sin decir nada, la pantalla dice de quién es el link y ofrece
/// entrar con ese acceso; al entrar, abre el link (`returnTo`). Con varias organizaciones, se elige con cuál, con la
/// elegida tildada (142).
export function OtherAccessPage({ target, returnTo, organizations }: {
  target: "consumer" | "business";
  returnTo: string;
  organizations: MeResponse["organizations"];
}) {
  const { t } = useTranslation(["otherAccess", "common"]);
  const { data: account } = useCurrentUser();
  const { switchAccess, isSwitching, hasError } = useSwitchAccess();
  const { hideActiveSection } = useAppChrome();
  // Tableros M-Otro-Acceso y M-Otro-Acceso-Persona, como M-Error-Org: la barra de abajo no marca ninguna sección.
  useEffect(() => {
    hideActiveSection?.(true);
    return () => hideActiveSection?.(false);
  }, [hideActiveSection]);
  const [choice, setChoice] = useState(organizations[0]?.id);
  // La lista autorizada puede cambiar al volver a la pestaña. Mostrar y enviar siempre el mismo destino.
  const selected = organizations.find(({ id }) => id === choice) ?? organizations[0];
  const business = target === "business";
  const personal = t("common:accessMenu.personal");
  const source = account?.access === "consumer" ? personal : activeOrganization(account)?.name;
  const destination = business ? selected?.name : personal;
  const title = !business ? t("personal") : organizations.length === 1 ? t("business", { name: organizations[0].name }) : t("someBusiness");
  const Icon = business ? BuildingIcon : UserIcon;

  return <div data-slot="other-access" className="flex min-h-full flex-1 items-center justify-center bg-[var(--fondo)] p-5">
    <div className="flex w-full max-w-112 flex-col items-center gap-5 text-center wrap-anywhere md:rounded-2xl md:border md:border-[var(--borde)] md:bg-[var(--superficie)] md:p-8">
      <span aria-hidden="true" className="inline-flex size-14 shrink-0 items-center justify-center rounded-2xl bg-[var(--marca-t)] text-[var(--marca-tx)]">
        <Icon className="size-6.5" />
      </span>
      <h1 className="text-[1.5rem] leading-[1.25] font-bold tracking-[-0.02em] text-[var(--t1)] max-md:text-[1.375rem]">{title}</h1>
      {source && destination ? <div role="group" aria-label={t("profiles")} className="flex max-w-full items-center justify-center gap-2.5 text-sm text-[var(--t2)]">
        <span aria-hidden="true" className="inline-flex size-6.5 shrink-0 items-center justify-center rounded-lg bg-[var(--s3)] text-xs font-semibold">{initials(source)}</span>
        <span className="min-w-0">{source}</span>
        <ArrowRight aria-hidden="true" className="size-4.5 shrink-0" />
        <span className="min-w-0 font-semibold text-[var(--marca-tx)]">{destination}</span>
      </div> : null}
      {/* 262: la organización se elige en la pieza, con sus iniciales y el rol en gris. */}
      {business && organizations.length > 1 ? <div className="self-stretch text-left">
        <Picker label={t("organizations")} value={selected?.id ?? ""} onChange={setChoice}
          options={organizations.map((organization) => ({
            value: organization.id,
            label: organization.name,
            description: organization.roleName ?? undefined,
            icon: <span className="inline-flex size-6 shrink-0 items-center justify-center rounded-[0.375rem] bg-[var(--s3)] text-[0.6875rem] font-bold text-[var(--t2)]">{initials(organization.name)}</span>,
          }))} />
      </div> : null}
      {hasError ? <FormError message={t("failed")} /> : null}
      <Button type="button" size="lg" className="w-full" disabled={business && !selected} pending={isSwitching} pendingLabel={t("entering")}
        onClick={() => {
          if (business && !selected) return;
          void switchAccess({ access: target, ...(business ? { tenantId: selected.id } : {}), returnTo });
        }}>
        {t(business ? "enterBusiness" : "enterPersonal")}
      </Button>
    </div>
  </div>;
}
