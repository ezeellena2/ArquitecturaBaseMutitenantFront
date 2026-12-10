import { useEffect } from "react";
import { Image } from "lucide-react";
import { useInView } from "@/shared/hooks/useInView";
import { usePrivateFile, type PrivateFileSource } from "@/shared/hooks/usePrivateFile";
import { cn } from "@/shared/lib/utils";

interface ThumbnailProps {
  readonly source?: PrivateFileSource;
  readonly alt: string;
  readonly className?: string;
  readonly onError?: (error: unknown) => void;
}

function ThumbnailImage({ source, alt, onError }: Omit<ThumbnailProps, "source"> & { source: PrivateFileSource }) {
  const { available, elementRef, error } = usePrivateFile(source);
  useEffect(() => { if (error) onError?.(error); }, [error, onError]);
  return available
    ? <img ref={elementRef} alt={alt} className="size-full object-cover" />
    : <Image className="size-4" role={alt ? "img" : undefined} aria-label={alt || undefined} aria-hidden={!alt || undefined} />;
}

/** Reserva la medida del mosaico y abre la respuesta autenticada cuando entra en vista. */
export function FileThumbnail({ source, alt, className, onError }: ThumbnailProps) {
  const [observe, seen] = useInView<HTMLSpanElement>();
  return (
    <span ref={observe} className={cn("inline-flex size-12 items-center justify-center overflow-hidden rounded bg-[var(--s2)] text-[var(--t2)]", className)}>
      {source && seen ? <ThumbnailImage source={source} alt={alt} onError={onError} /> :
        <Image className="size-4" role={alt ? "img" : undefined} aria-label={alt || undefined} aria-hidden={!alt || undefined} />}
    </span>
  );
}
