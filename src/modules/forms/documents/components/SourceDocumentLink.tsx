import { Link } from "react-router";
import { formDocumentsPath } from "../../registration";

export function SourceDocumentLink({ id, fileName }: { id: string; fileName: string }) {
  const search = new URLSearchParams({ documento: id });
  return <Link to={{ pathname: formDocumentsPath, search: search.toString() }}
    className="break-words font-medium text-[var(--marca-tx)] underline">{fileName}</Link>;
}
