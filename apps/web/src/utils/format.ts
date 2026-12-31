export function formatNumber(value: number): string {
  return new Intl.NumberFormat('vi-VN').format(Math.round(value));
}

export function formatCompactNumber(value: number): string {
  if (value >= 1_000_000) {
    return `${(value / 1_000_000).toFixed(1).replace('.', ',')}M`;
  }
  if (value >= 1_000) {
    return `${(value / 1_000).toFixed(1).replace('.', ',')}K`;
  }
  return formatNumber(value);
}

export function formatDuration(minutes: number): string {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  if (h <= 0) return `${m} phút`;
  return m > 0 ? `${h}g ${m}p (${minutes}p)` : `${h} giờ (${minutes}p)`;
}

export function formatPercent(ratioOrPercent: number, isRatio = false): string {
  const val = isRatio ? ratioOrPercent * 100 : ratioOrPercent;
  return `${Math.round(val * 10) / 10}%`;
}

export function formatFileSize(bytes: number): string {
  if (bytes >= 1024 * 1024) {
    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  }
  return `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

export function formatVnd(amount: number): string {
  return `${new Intl.NumberFormat('vi-VN').format(Math.round(amount))}đ`;
}

export function formatCompactVnd(amount: number): string {
  if (amount >= 1_000_000_000) {
    const val = amount / 1_000_000_000;
    return `${Number.isInteger(val) ? val : val.toFixed(1).replace('.', ',')} tỷ`;
  }
  if (amount >= 1_000_000) {
    const val = amount / 1_000_000;
    return `${Number.isInteger(val) ? val : val.toFixed(1).replace('.', ',')} triệu`;
  }
  if (amount >= 1_000) {
    const val = amount / 1_000;
    return `${Number.isInteger(val) ? val : val.toFixed(0)}k`;
  }
  return formatVnd(amount);
}
