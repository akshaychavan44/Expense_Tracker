"use client";

import { createContext, useContext, type ReactNode } from "react";
import type { Catalog } from "@/server/catalog";

const CatalogContext = createContext<Catalog>({ products: [], suppliers: [] });
export const useCatalog = () => useContext(CatalogContext);

/** The shop's products and suppliers, for suggestions and for understanding speech. */
export function CatalogProvider({ catalog, children }: { catalog: Catalog; children: ReactNode }) {
  return <CatalogContext value={catalog}>{children}</CatalogContext>;
}
