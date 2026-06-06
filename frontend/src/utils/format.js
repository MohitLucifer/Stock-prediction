const inr = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  maximumFractionDigits: 2,
});

export function formatINR(value) {
  if (value == null || Number.isNaN(value)) return "—";
  return inr.format(value);
}

export function formatPct(value) {
  if (value == null || Number.isNaN(value)) return "—";
  const sign = value > 0 ? "+" : "";
  return `${sign}${value.toFixed(2)}%`;
}

export function tickerName(ticker) {
  return ticker.replace(/\.NS$/, "");
}
