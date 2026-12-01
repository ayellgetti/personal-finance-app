import { createContext, useContext } from "react";

export type PageHeader = { title: string; description: string };

/** AppLayout provides the current page title; ModulePage renders it beside its actions. */
export const PageHeaderContext = createContext<PageHeader | null>(null);

export function usePageHeader(): PageHeader | null {
  return useContext(PageHeaderContext);
}
