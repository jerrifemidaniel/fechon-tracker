export const ngn = (n: number | string | null | undefined): string => {
  if (n === null || n === undefined) return '₦0';
  const value = typeof n === 'string' ? parseFloat(n) : n;
  return '₦' + value.toLocaleString('en-NG', { maximumFractionDigits: 0 });
};

export const num = (n: number | string | null | undefined): string => {
  if (n === null || n === undefined) return '0';
  const value = typeof n === 'string' ? parseFloat(n) : n;
  return value.toLocaleString('en-NG', { maximumFractionDigits: 2 });
};

export const dateFmt = (d: string | Date | null | undefined): string => {
  if (!d) return '—';
  const date = typeof d === 'string' ? new Date(d) : d;
  return date.toLocaleDateString('en-NG', { day: '2-digit', month: 'short', year: 'numeric' });
};

export const dateTimeFmt = (d: string | Date | null | undefined): string => {
  if (!d) return '—';
  const date = typeof d === 'string' ? new Date(d) : d;
  return date.toLocaleString('en-NG', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
};

export const relativeTime = (d: string | Date): string => {
  const date = typeof d === 'string' ? new Date(d) : d;
  const diff = Date.now() - date.getTime();
  const minutes = Math.floor(diff / 60000);
  const hours = Math.floor(minutes / 60);
  const days = Math.floor(hours / 24);
  if (minutes < 1) return 'just now';
  if (minutes < 60) return `${minutes}m ago`;
  if (hours < 24) return `${hours}h ago`;
  if (days < 30) return `${days}d ago`;
  return dateFmt(date);
};
