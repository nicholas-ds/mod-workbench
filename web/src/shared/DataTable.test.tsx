import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import type { ReactNode } from "react";
import { DataTable, DataTableProps } from "./DataTable";

vi.mock("simplebar-react", () => ({
  default: (props: { children?: ReactNode }) => <div>{props.children}</div>,
}));

afterEach(cleanup);

interface Row { readonly id: string; readonly name: string }

const rows: readonly Row[] = [
  { id: "a", name: "Alpha" },
  { id: "b", name: "Beta" },
];

const props: DataTableProps<Row> = {
  columns: ["name"],
  rows,
  rowKey: (row) => row.id,
  renderCell: (row) => row.name,
};

it("renders one keyed row per record", () => {
  render(<DataTable {...props} />);
  expect(screen.getByRole("cell", { name: "Alpha" })).toBeTruthy();
  expect(screen.getByRole("cell", { name: "Beta" })).toBeTruthy();
});

it("clicks a row and calls onRowClick with that row", () => {
  const onRowClick = vi.fn();
  render(<DataTable {...props} onRowClick={onRowClick} />);
  fireEvent.click(screen.getByRole("cell", { name: "Beta" }).closest("tr") as HTMLElement);
  expect(onRowClick).toHaveBeenCalledWith(rows[1]);
});

it("keeps the same row DOM node when a cell changes", () => {
  const view = render(<DataTable {...props} />);
  const tr = screen.getByRole("cell", { name: "Alpha" }).closest("tr") as HTMLElement;
  view.rerender(<DataTable {...props} rows={[{ id: "a", name: "Gamma" }]} />);
  expect(screen.getByRole("cell", { name: "Gamma" }).closest("tr")).toBe(tr);
});
