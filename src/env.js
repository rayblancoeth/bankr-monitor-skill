export function defaultBankrApiKey(override) {
  const o = override != null && String(override).trim();
  if (o) return o;
  return process.env.BANKR_API_KEY?.trim() || null;
}
