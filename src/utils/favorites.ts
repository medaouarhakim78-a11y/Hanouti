const FAVORITES_STORAGE_KEY = 'hanouti-favorite-listings';

export const readFavoriteListingIds = (
  storage?: Pick<Storage, 'getItem'>
): string[] => {
  if (!storage && typeof window === 'undefined') return [];

  try {
    const raw = (storage ?? window.localStorage).getItem(FAVORITES_STORAGE_KEY);
    if (!raw) return [];

    let parsed: unknown;
    try {
      parsed = JSON.parse(raw);
    } catch {
      return [];
    }

    if (!Array.isArray(parsed)) return [];
    return Array.from(
      new Set(parsed.filter((id): id is string => typeof id === 'string' && id.trim().length > 0))
    );
  } catch (error) {
    console.error('Unable to read saved HANOUTI favorites.', error);
    return [];
  }
};

export const saveFavoriteListingIds = (
  ids: string[],
  storage?: Pick<Storage, 'setItem'>
): boolean => {
  if (!storage && typeof window === 'undefined') return false;

  try {
    (storage ?? window.localStorage).setItem(
      FAVORITES_STORAGE_KEY,
      JSON.stringify(Array.from(new Set(ids.filter((id) => id.trim().length > 0))))
    );
    return true;
  } catch (error) {
    console.error('Unable to save HANOUTI favorites.', error);
    return false;
  }
};
