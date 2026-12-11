export interface Coordinates {
  readonly latitude: number;
  readonly longitude: number;
}

/** Igual para todos los idiomas. El enlace solo comunica la ubicación al abrirlo. */
export function locationCoordinates({ latitude, longitude }: Coordinates): string | null {
  if (!(latitude >= -90 && latitude <= 90 && longitude >= -180 && longitude <= 180)) return null;
  return `${latitude.toFixed(6)}, ${longitude.toFixed(6)}`;
}

export function locationMapHref(point: Coordinates): string | null {
  const coordinates = locationCoordinates(point);
  return coordinates ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(coordinates)}` : null;
}
