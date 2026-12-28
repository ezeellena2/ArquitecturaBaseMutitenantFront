import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { countOf } from "@/shared/format/countOf";
import { useFormat } from "@/shared/format/useFormat";
import { Banner } from "@/shared/ui/Banner";
import { Button } from "@/shared/ui/button";
import { probeConnection, type ConnectionCounts } from "../api/probe";

/** Al cerrar la entrega se corta la prueba y se descarta el resultado. El secreto no pasa por la caché. */
export function IntegrationProbe({ secret }: { secret: string }) {
  const { t } = useTranslation("integrations");
  const format = useFormat();
  const controller = useRef<AbortController | null>(null);
  const [pending, setPending] = useState(false);
  const [result, setResult] = useState<ConnectionCounts | null>();
  useEffect(() => () => controller.current?.abort(), []);
  async function probe() {
    if (controller.current) return;
    const abort = new AbortController();
    controller.current = abort;
    setPending(true);
    const counts = await probeConnection(secret, abort.signal).catch(() => null);
    if (abort.signal.aborted) return;
    controller.current = null;
    setResult(counts);
    setPending(false);
  }
  const summary = result ? t("connect.total", countOf(format, result.total)) : "";
  return <div className="space-y-2">
    {!pending && result === null && <Banner tone="warning">{t("connect.failed")}</Banner>}
    {!pending && result && <Banner tone="success">
      {result.reads === undefined || result.writes === undefined ? t("connect.legacy", { summary }) :
        t("connect.success", { summary, reads: t("connect.reads", countOf(format, result.reads)), writes: t("connect.writes", countOf(format, result.writes)) })}
    </Banner>}
    <Button type="button" variant="outline" className="max-md:w-full" pending={pending} pendingLabel={t("connect.testing")}
      onClick={() => { void probe(); }}>{t(result === undefined ? "connect.test" : "connect.retry")}</Button>
  </div>;
}
