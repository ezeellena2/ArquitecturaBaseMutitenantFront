import { useEffect, useState } from "react";
import { nowUtc } from "@/shared/time/serverClock";
import { DateText } from "../format/DateText";

/** La fecha de la portada del Inicio. Si sigue abierto a medianoche, cambia solo la fecha, sin volver a pedir los datos. */
export function HomeDate() {
  const [instant, setInstant] = useState(nowUtc);
  useEffect(() => {
    const timer = setInterval(() => setInstant(nowUtc()), 60_000);
    return () => clearInterval(timer);
  }, []);
  return <DateText value={instant} className="whitespace-nowrap" />;
}
