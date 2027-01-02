import { useRef, type ComponentProps, type ReactNode } from "react";
import { useQuickDetail } from "@/shared/hooks/useQuickDetail";
import { useRestoreFocusOnClose } from "@/shared/hooks/useRestoreFocusOnClose";
import { useAppChrome } from "./app/AppChrome";
import { CompactIdentity, CompactPhoneRow } from "./app/ListRow";
import { CursorTable } from "./CursorTable";
import type { Column } from "./DataTable";
import { DetailGrid, type DetailGridItem } from "./DetailGrid";
import { Dialog, DialogBody, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "./dialog";
import { DateText } from "./format/DateText";
import { TextWithEmails } from "./format/EmailText";

type AuditListProps<T> = Pick<ComponentProps<typeof CursorTable<T>>, "emptyTitle" | "emptyAction" | "pageSize" | "onPageSizeChange"> & {
  list: ComponentProps<typeof CursorTable<T>>["list"] & { isPlaceholderData: boolean };
  scope: string;
  heading: string;
  when: string;
  icon: ReactNode;
  title: (entry: T) => string;
  /** Lo que se compara sin abrir la ficha, cada dato en su columna (206): sobre qué o dónde, quién y el motivo. */
  columns: readonly Column<T>[];
  openLabel: (entry: T, phone: boolean) => string;
  details: (entry: T, phone: boolean) => DetailGridItem[];
};

// La consulta pertenece al acceso y a los filtros actuales. Si la lista cambia, no se conserva una copia del evento.
export function AuditList<T extends { id: string; occurredAtUtc: string }>({
  list, scope, heading, when, icon, title, columns, openLabel, details, ...empty
}: AuditListProps<T>) {
  const { phone } = useAppChrome();
  const { selection, open, close } = useQuickDetail(scope, list.isFetching);
  const selected = selection && !list.isPlaceholderData && !list.error
    ? list.items.find((row) => row.id === selection.id) : undefined;
  // La relectura ya terminó. Si desapareció la fila, useQuickDetail recupera la posición al cerrar.
  if (selection && !selected) close(Promise.resolve());
  const emptyList = useRef<HTMLDivElement>(null);
  const restore = useRestoreFocusOnClose(Boolean(selected), phone && !list.items.length ? emptyList : selection?.trigger);
  const date = (row: T) => <DateText value={row.occurredAtUtc} kind="dateTime" />;
  const identity = (row: T) => <CompactIdentity id={row.id} title={<TextWithEmails value={title(row)} />} label={openLabel(row, phone)}
    leading={<span aria-hidden="true" className="inline-flex size-8 shrink-0 items-center justify-center rounded-xl bg-[var(--marca-t)] text-[var(--marca-tx)]">{icon}</span>}
    onOpen={(trigger) => open(row.id, trigger, (phone ? list.items : list.cursorPage.items).indexOf(row))} />;
  return <>
    <div role="group" aria-label={heading} tabIndex={-1} ref={emptyList}>
      <CursorTable<T> list={list} {...empty} rowKey={(row) => row.id} openRowKey={selected?.id ?? null}
        columns={[
          { id: "action", header: heading, type: "custom", mobile: "primary", className: "py-0", cell: identity },
          ...columns,
          { id: "occurredAtUtc", header: when, type: "custom", mobile: "status", className: "w-44", cell: date },
        ]}
        mobileRow={(row) => <CompactPhoneRow identity={identity(row)} summary={date(row)} />} />
    </div>
    <Dialog open={Boolean(selected)} onOpenChange={(value) => { if (!value) close(); }}>
      <DialogContent onCloseAutoFocus={restore}>
        <DialogHeader><DialogTitle>{selected && title(selected)}</DialogTitle></DialogHeader>
        {selected && <DialogBody><DetailGrid phone={phone} items={[
          { key: "when", label: when, value: date(selected) },
          ...details(selected, phone),
        ]} /></DialogBody>}
        <DialogFooter showCloseButton />
      </DialogContent>
    </Dialog>
  </>;
}
