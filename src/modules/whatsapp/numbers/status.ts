import { defineStatusTones } from "@/shared/format/statusTones";

/** WA-Admin y Plat-WA-Numero (.w-est): conectado en verde; sin medio de pago, para reconectar y restringido en rojo; desconectado en gris. */
export const numberStatusTones = defineStatusTones("WhatsAppNumberStatus", {
  Connected: "success",
  PaymentMissing: "danger",
  ReconnectRequired: "danger",
  Restricted: "danger",
  Disconnected: "neutral",
});

/** WA-Admin y M-WA-Admin (Calidad): Alta en verde, Media en celeste, Baja en rojo. */
export const qualityTones = defineStatusTones("WhatsAppQualityRating", {
  Unknown: "neutral",
  Green: "success",
  Yellow: "pending",
  Red: "danger",
});

/** «Ir a Meta»: el medio de pago se carga en el WhatsApp Manager de la cuenta. */
export const whatsappManagerUrl = "https://business.facebook.com/wa/manage/home/";

/** «Ir a Meta» desde Restringido por Meta: lleva directo al WhatsApp Manager donde está el estado de la cuenta. */
export const metaWhatsAppManagerUrl = "https://business.facebook.com/latest/whatsapp_manager/";
