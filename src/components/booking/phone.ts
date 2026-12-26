/** Приводит номер к виду +998901234567. Возвращает null, если номер неполный. */
export function normalizePhone(value: string): string | null {
  const digits = value.replace(/\D/g, "");
  if (digits.length === 9 && !value.trim().startsWith("+")) return `+998${digits}`;
  if (digits.startsWith("998")) return digits.length === 12 ? `+${digits}` : null;
  return digits.length >= 10 && digits.length <= 15 ? `+${digits}` : null;
}

export function prettyPhone(phone: string) {
  const match = /^\+998(\d{2})(\d{3})(\d{2})(\d{2})$/.exec(phone);
  return match ? `+998 ${match[1]} ${match[2]}-${match[3]}-${match[4]}` : phone;
}
