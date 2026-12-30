import type { ComponentProps } from "react";

// Based on the Origin UI table (21st.dev/@originui), without its sample colours: the page
// that uses it decides how the table looks.

export const Table = ({ className = "", ...props }: ComponentProps<"table">) => (
  <table className={`w-full border-collapse ${className}`} {...props} />
);
export const TableHeader = (props: ComponentProps<"thead">) => <thead {...props} />;
export const TableBody = (props: ComponentProps<"tbody">) => <tbody {...props} />;
export const TableFooter = (props: ComponentProps<"tfoot">) => <tfoot {...props} />;
export const TableRow = (props: ComponentProps<"tr">) => <tr {...props} />;
export const TableHead = ({ className = "", ...props }: ComponentProps<"th">) => (
  <th scope="col" className={`px-2 py-2 text-left align-middle font-semibold ${className}`} {...props} />
);
export const TableCell = ({ className = "", ...props }: ComponentProps<"td">) => (
  <td className={`px-2 py-3 align-middle ${className}`} {...props} />
);
