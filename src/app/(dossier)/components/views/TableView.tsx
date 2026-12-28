import { columnLabel, tableCell } from "../../services/view-models";
import type { TableCell, TableViewProps } from "../../types";
import { badgeToneClass } from "../badge-tones";
import { ExtensionLink } from "./ExtensionLink";

export function TableView({
  items,
  columns,
  facets,
  title,
  extensionById,
}: TableViewProps) {
  const showAnexo = items.some((item) => {
    if (!item.extension) return false;
    return extensionById?.[item.extension] !== undefined;
  });

  return (
    <div className="overflow-x-auto rounded-lg border border-border bg-card">
      <table className="w-full border-collapse text-left text-sm">
        <caption className="px-4 py-3 text-left text-sm font-semibold text-foreground">
          {title}
        </caption>
        <thead>
          <tr className="border-b border-border">
            {columns.map((column) => (
              <th
                key={column}
                scope="col"
                className="px-4 py-2 text-xs font-medium uppercase tracking-wide text-muted-foreground"
              >
                {columnLabel(column, facets)}
              </th>
            ))}
            {showAnexo ? (
              <th
                scope="col"
                className="px-4 py-2 text-xs font-medium uppercase tracking-wide text-muted-foreground"
              >
                Anexo
              </th>
            ) : null}
          </tr>
        </thead>
        <tbody>
          {items.map((item) => {
            const extension = item.extension
              ? extensionById?.[item.extension]
              : undefined;
            return (
              <tr
                key={item.id}
                className="border-b border-border last:border-b-0"
              >
                {columns.map((column) => (
                  <td
                    key={column}
                    className="px-4 py-2 align-top text-foreground"
                  >
                    <TableCellView cell={tableCell(item, column, facets)} />
                  </td>
                ))}
                {showAnexo ? (
                  <td className="px-4 py-2 align-top text-foreground">
                    {extension ? (
                      <ExtensionLink extension={extension} />
                    ) : (
                      <span className="text-muted-foreground">—</span>
                    )}
                  </td>
                ) : null}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

function TableCellView({ cell }: { cell: TableCell }) {
  if (cell.kind === "text") return <span>{cell.text ?? ""}</span>;

  if (cell.kind === "badges") {
    return (
      <div className="flex flex-wrap gap-1">
        {(cell.badges ?? []).map((badge, index) => (
          <span
            key={`${badge.text}-${index}`}
            className={`rounded-full px-2 py-0.5 text-xs font-medium ${badgeToneClass[badge.tone]}`}
          >
            {badge.text}
          </span>
        ))}
      </div>
    );
  }

  if (cell.kind === "chips") {
    return (
      <div className="flex flex-wrap gap-1">
        {(cell.chips ?? []).map((chip, index) => (
          <span
            key={`${chip}-${index}`}
            className="rounded-md border border-border bg-muted px-1.5 py-0.5 text-xs text-muted-foreground"
          >
            {chip}
          </span>
        ))}
      </div>
    );
  }

  if (cell.kind === "links") {
    return (
      <ul className="flex flex-col gap-1">
        {(cell.links ?? []).map((link, index) => (
          <li key={`${link.href}-${index}`}>
            <a
              href={link.href}
              target="_blank"
              rel="noopener noreferrer"
              className="text-primary underline underline-offset-2"
            >
              {link.label}
            </a>
          </li>
        ))}
      </ul>
    );
  }

  return <span className="text-muted-foreground">—</span>;
}
