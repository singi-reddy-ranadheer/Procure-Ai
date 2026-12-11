import type { RowData } from '@tanstack/react-table';

declare module '@tanstack/react-table' {
  // Extend ColumnMeta so the ComplianceMatrix can store a custom `sticky`
  // flag used to keep the requirement column pinned while scrolling.
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  interface ColumnMeta<TData extends RowData, TValue> {
    sticky?: boolean;
  }
}
