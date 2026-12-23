import { cache } from "react";
import { prisma } from "@/lib/prisma";

// Property sales registered by the Registry Agency, per registry office and
// quarter (decided 24.12.2026). Public statistics of a state agency, named
// with every figure. An office covers its town and the villages around it.

export const REGISTRY_URL = "https://www.registryagency.bg/bg/registri/imoten-registar/statistika/";

export type RegistrySalesData = { offices: Record<string, number> };
export type CitySales = { quarter: string; sales: number }[];

// "III тр. 2026"
export const shortQuarter = (quarter: string) => {
  const [y, q] = quarter.split("-Q");
  return `${["", "I", "II", "III", "IV"][Number(q)]} тр. ${y}`;
};

const yearBefore = (quarter: string) => {
  const [y, q] = quarter.split("-Q");
  return `${Number(y) - 1}-Q${q}`;
};

// One office's sales, oldest first, and the newest quarter against the same
// quarter a year earlier.
export const getCitySales = cache(async (office: string) => {
  const rows = await prisma.registrySales.findMany({ orderBy: { quarter: "asc" } });
  const series: CitySales = rows.flatMap((r) => {
    const sales = (r.data as RegistrySalesData).offices[office];
    return typeof sales === "number" ? [{ quarter: r.quarter, sales }] : [];
  });
  const last = series.at(-1);
  if (!last) return null;
  const before = series.find((s) => s.quarter === yearBefore(last.quarter));
  const change = before ? Math.round((last.sales / before.sales - 1) * 1000) / 10 : null;
  return { series, last, before: before ?? null, change };
});
