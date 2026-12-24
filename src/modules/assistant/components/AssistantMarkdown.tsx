import type { Components } from "react-markdown";
import { MarkdownTextPrimitive } from "@assistant-ui/react-markdown";
import remarkGfm from "remark-gfm";

// Una tabla no parte palabras: cada columna mide al menos su palabra más larga (con un tope, para un texto sin espacios) y, si
// no entran todas, se desplaza la tabla adentro de su caja.
const markdownComponents: Components = {
  a: ({ children }) => <span>{children}</span>,
  img: ({ alt }) => <>{alt}</>,
  table: ({ children }) => <div className="my-2 max-w-full overflow-x-auto rounded-xl border border-[var(--borde)] bg-[var(--superficie)]"><table tabIndex={0} className="w-full border-collapse text-left text-[0.875rem] [&_tbody_td:first-child]:font-medium">{children}</table></div>,
  th: ({ children }) => <th className="bg-[var(--s2)] px-4 py-2.5 text-[0.8125rem] font-semibold text-[var(--t2)] max-w-60 wrap-break-word max-md:px-2.5">{children}</th>,
  td: ({ children }) => <td className="border-t border-[var(--borde)] px-4 py-2.5 max-w-60 wrap-break-word max-md:px-2.5">{children}</td>,
  pre: ({ children }) => <pre className="my-2 max-w-full whitespace-pre-wrap rounded-[0.5rem] bg-[var(--s2)] p-3 [overflow-wrap:anywhere]">{children}</pre>,
  code: ({ children, className }) => <code className={className ?? "rounded-[0.25rem] bg-[var(--s2)] px-1 [overflow-wrap:anywhere]"}>{children}</code>,
};

export function AssistantMarkdown() {
  return <div className="min-w-0 max-w-full text-[0.9375rem] leading-[1.6] text-[var(--t1)] [overflow-wrap:anywhere] max-md:text-[1rem] [&_li]:my-[2px] [&_ol]:mb-2 [&_ol]:mt-[2px] [&_ol]:list-decimal [&_ol]:pl-5 [&_p]:mb-1.5 [&_p:last-child]:mb-0 [&_strong]:font-semibold [&_ul]:mb-2 [&_ul]:mt-[2px] [&_ul]:list-disc [&_ul]:pl-5">
    <MarkdownTextPrimitive smooth={false} skipHtml remarkPlugins={[remarkGfm]} components={{ ...markdownComponents, CodeHeader: () => null }} />
  </div>;
}
