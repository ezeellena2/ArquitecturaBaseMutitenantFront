/** MO1. Miniatura sin controles reales. Parte siempre de los tokens de fábrica, incluso con una barra de color ya aplicada. */
import { Bell, Check, Ellipsis, Home, MessageSquare, Users } from "lucide-react";
import { memo, useEffect, useState, type CSSProperties } from "react";
import { useTranslation } from "react-i18next";
import { brandFontStack, loadBrandFont } from "./fonts";
import { derivePalette, factoryTokens, type BrandColors } from "./palette";

interface PreviewProps {
  colors: BrandColors;
  font: string;
  organization: string;
}

const names = ["Tomás Acosta", "Lucía Fernández", "Julieta Sosa", "Martín Paz", "Carolina Vega"];
const button = "inline-flex items-center justify-center rounded border border-[var(--marca-boton-borde)] bg-[var(--marca-boton)] px-1.5 py-1 font-semibold text-[var(--marca-boton-tx)]";
const cover = "relative isolate px-2 py-1.5 text-[var(--superficie)]";

function Samples({ link }: { link: string }) {
  const { t } = useTranslation("brand");
  return <div className="mt-3.5 hidden gap-3.5 md:grid @min-[22rem]:grid-cols-[8.375rem_1fr]">
    <div className="rounded-xl border border-[var(--borde)] bg-[var(--fondo)] p-1.5 text-[0.5625rem]">
      <b className="block pb-1.5">{t("preview.home")}</b>
      <div data-slot="page-cover" className={cover}>{t("preview.greeting")}</div>
      {[[t("preview.expired"), t("preview.resend")], [t("preview.domain"), t("preview.verify")]].map(([title, action]) =>
        <div key={title} className="flex flex-wrap justify-between gap-1 border-b border-[var(--borde)] bg-[var(--superficie)] p-1.5">
          {title}<span className={link}>{action}</span>
        </div>)}
      <div className="mt-2 flex justify-between px-2"><span className={link}>{t("preview.home")}</span>{t("preview.more")}</div>
    </div>
    <div className="grid content-center gap-3 text-xs">
      <div className="flex flex-wrap items-center gap-2"><span className={button}>{t("preview.button")}</span>
        <span className="rounded border border-[var(--borde)] p-1">{t("preview.second")}</span><span className={link}>{t("preview.link")}</span>
      </div>
      <span className="rounded border border-[var(--foco)] px-2 py-1.5 ring-2 ring-[var(--foco-halo)]">{t("preview.input")}</span>
      <div className="flex flex-wrap items-center gap-2">
        <Check className="size-4 rounded bg-[var(--marca)] text-[var(--superficie)]" />{t("preview.checked")}
        <span className="flex h-4 w-7 justify-end rounded-full bg-[var(--marca)] p-0.5"><span className="size-3 rounded-full bg-[var(--superficie)]" /></span>{t("preview.on")}
      </div>
      <div><span className="rounded bg-[var(--marca)] px-2 py-1 text-[var(--superficie)]">{t("preview.actives")}</span> {t("preview.all")}</div>
    </div>
  </div>;
}

const Miniature = memo(function Miniature({ colors, font, organization }: PreviewProps) {
  const { t } = useTranslation("brand");
  const { tokens, adjustments } = derivePalette(colors);
  const style = {
    ...factoryTokens, "--cabecera-fondo": factoryTokens["--superficie"], "--cabecera-titulo": factoryTokens["--t1"],
    "--cabecera-acento": factoryTokens["--marca"], ...tokens, fontFamily: brandFontStack(font),
  } as CSSProperties;
  const link = adjustments.some((item) => item.reason === "linksUnderlined")
    ? "font-semibold text-[var(--marca-tx)] underline" : "font-semibold text-[var(--marca-tx)]";
  return <div role="img" aria-label={t("preview.app")} style={style} className="@container bg-[var(--superficie)] leading-tight text-[var(--t1)]">
    <div aria-hidden="true" className="grid grid-cols-[26%_minmax(0,1fr)] overflow-hidden rounded-lg border border-[var(--borde)] bg-[var(--fondo)] text-[0.5625rem]">
      <div className="bg-[var(--lateral)] text-[var(--lateral-texto)]">
        <div className="flex min-h-7 items-center gap-1 px-1.5 py-0.5 font-semibold" style={colors.topBar
          ? { background: "var(--cabecera-fondo)", color: "var(--cabecera-titulo)" } : { color: "var(--lateral-titulo)" }}>
          <span className="min-w-0 wrap-anywhere">{organization}</span>
        </div>
        <div className="p-1.5 text-[var(--lateral-tenue)]">{t("preview.organization")}</div>
        <div className="flex items-center gap-1 p-1.5"><Home className="size-2.5" />{t("preview.home")}</div>
        <div className="flex items-center gap-1 border-l-2 border-[var(--lateral-acento)] bg-[var(--lateral-activo)] px-1 py-1.5 text-[var(--lateral-seleccion)]"><Users className="size-2.5" />{t("preview.users")}</div>
        <div className="flex items-center gap-1 p-1.5"><MessageSquare className="size-2.5" />{t("preview.messages")}</div>
      </div>
      <div>
        <div className="flex h-7 items-center justify-between bg-[var(--cabecera-fondo)] px-2 text-[var(--cabecera-titulo)]">
          <span>{t("preview.home")}{" / "}<b>{t("preview.users")}</b></span><Bell className="size-2.5" />
        </div>
        <div className="p-2">
          <div data-slot="page-cover" className={cover}><b className="block text-xs">{t("preview.users")}</b><div className="min-w-0 wrap-anywhere">{organization}</div></div>
          <div className="my-1.5 overflow-hidden rounded border border-[var(--borde)] bg-[var(--superficie)]">
            <div className="flex justify-between bg-[var(--cab)] px-1.5 py-1 font-semibold text-[var(--t2)]">
              <span className="text-[var(--cab-acento)]">{t("preview.name")}{" ↑"}</span>{t("preview.status")}
            </div>
            {names.map((name) => <div key={name} className="flex min-h-5 items-center gap-1 border-t border-[var(--borde)] px-1.5 odd:bg-[var(--fila-alterna)] md:min-h-6 max-md:nth-[n+5]:hidden">
              <span className="mr-auto min-w-0 wrap-anywhere font-medium">{name}</span><i className="size-1 rounded-full bg-[var(--ok)]" />{t("preview.active")}<Ellipsis className="size-2.5" />
            </div>)}
          </div>
          <div className="flex flex-wrap items-center justify-end gap-1.5"><span className={link}>{t("preview.view")}</span>
            <span className="hidden rounded border border-[var(--borde)] p-1 @min-[20rem]:inline">{t("preview.export")}</span>
            <span className={button}>{t("preview.invite")}</span>
          </div>
        </div>
      </div>
    </div>
    <Samples link={link} />
  </div>;
});

export function BrandPreview({ colors, font, organization }: PreviewProps) {
  const [frame, setFrame] = useState(colors);
  useEffect(() => {
    const next = requestAnimationFrame(() => setFrame(colors));
    return () => cancelAnimationFrame(next);
  }, [colors]);
  useEffect(() => { void loadBrandFont(font).catch(() => undefined); }, [font]);
  return <Miniature colors={frame} font={font} organization={organization} />;
}
