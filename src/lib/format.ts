export const numberFormat = new Intl.NumberFormat("en-us", {
  minimumFractionDigits: 0,
  maximumFractionDigits: 0,
});

export const numberFormatCurrency = new Intl.NumberFormat("en-us", {
  style: "currency",
  currency: "USD",
  minimumFractionDigits: 0,
  maximumFractionDigits: 0,
});

export const numberFormatRatio = new Intl.NumberFormat("en-us", {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

export const numberFormatPercent = new Intl.NumberFormat("en-us", {
  style: "percent",
  minimumIntegerDigits: 1,
  minimumFractionDigits: 1,
  maximumFractionDigits: 1,
});

export const formatLastUpdated = (dateStr: string | null | undefined): string => {
  if (!dateStr) return "";
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return dateStr;
  return new Intl.DateTimeFormat("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
    timeZoneName: "short",
    timeZone: "America/New_York",
  }).format(d);
};

export const getMostRecentDate = (d1: string | null | undefined, d2: string | null | undefined): string | undefined => {
  if (!d1 && !d2) return undefined;
  if (!d1) return d2 ?? undefined;
  if (!d2) return d1;
  const t1 = new Date(d1).getTime();
  const t2 = new Date(d2).getTime();
  if (Number.isNaN(t1) && Number.isNaN(t2)) return d1;
  if (Number.isNaN(t1)) return d2;
  if (Number.isNaN(t2)) return d1;
  return t1 >= t2 ? d1 : d2;
};
