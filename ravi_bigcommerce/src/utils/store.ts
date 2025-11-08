export const extractStoreHash = (context: string): string => {
  const parts = context.split('/');
  const storeHash = parts[1];
  if (!storeHash) {
    throw new Error(`Invalid BigCommerce context: ${context}`);
  }
  return storeHash;
};

export const toBoolean = (value: unknown, fallback = false): boolean => {
  if (typeof value === 'boolean') {
    return value;
  }
  if (typeof value === 'number') {
    return value !== 0;
  }
  if (typeof value === 'string') {
    const normalized = value.trim().toLowerCase();
    return ['1', 'true', 'yes', 'on'].includes(normalized);
  }
  return fallback;
};

export const sanitizeList = (value: string | null | undefined): string[] => {
  if (!value) {
    return [];
  }
  return value
    .split(/\r?\n|,/)
    .map((item) => item.trim())
    .filter(Boolean);
};
