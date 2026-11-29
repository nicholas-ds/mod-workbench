import { ReactNode } from "react";
import SimpleBar from "simplebar-react";
import "simplebar-react/dist/simplebar.min.css";

export interface DataTableProps<Row> {
  readonly columns: readonly string[];
  readonly rows: readonly Row[];
  readonly rowKey: (row: Row) => string;
  readonly renderCell: (row: Row, column: string) => ReactNode;
  readonly onRowClick?: (row: Row) => void;
}

export function DataTable<Row>(props: DataTableProps<Row>): JSX.Element {
  return (
    <SimpleBar className="scrollable table-scroll" autoHide={false}>
      <table>
        <thead>
          <tr>{props.columns.map((column) => <th key={column}>{column}</th>)}</tr>
        </thead>
        <tbody>
          {props.rows.map((row) => (
            <tr key={props.rowKey(row)} onClick={() => props.onRowClick?.(row)}>
              {props.columns.map((column) => (
                <td key={column}>{props.renderCell(row, column)}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </SimpleBar>
  );
}
