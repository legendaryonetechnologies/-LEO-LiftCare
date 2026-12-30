export function uid(prefix = 'id'): string {
  const rand = Math.random().toString(36).slice(2, 8);
  return `${prefix}_${Date.now().toString(36)}_${rand}`;
}

export function nextRefCode(prefix: string, existingCodes: string[]): string {
  const year = new Date().getFullYear().toString().slice(-2);
  let maxNum = 0;
  const re = new RegExp(`^${prefix}-\\d{2}-(\\d+)$`);
  for (const code of existingCodes) {
    const m = re.exec(code);
    if (m) {
      const n = parseInt(m[1], 10);
      if (n > maxNum) maxNum = n;
    }
  }
  return `${prefix}-${year}-${String(maxNum + 1).padStart(3, '0')}`;
}
