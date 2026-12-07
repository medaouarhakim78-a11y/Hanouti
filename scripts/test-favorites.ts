import { readFavoriteListingIds, saveFavoriteListingIds } from '../src/utils/favorites';

function assertEqual(actual: unknown, expected: unknown, message: string): void {
  if (JSON.stringify(actual) !== JSON.stringify(expected)) {
    throw new Error(`${message}: expected ${JSON.stringify(expected)}, got ${JSON.stringify(actual)}`);
  }
}

const values = new Map<string, string>();
const storage = {
  getItem: (key: string) => values.get(key) ?? null,
  setItem: (key: string, value: string) => values.set(key, value),
};

assertEqual(readFavoriteListingIds(storage), [], 'Missing saved favorites should be empty');
assertEqual(
  saveFavoriteListingIds(['listing-1', 'listing-1', '', 'listing-2'], storage),
  true,
  'Favorites should save successfully'
);
assertEqual(
  readFavoriteListingIds(storage),
  ['listing-1', 'listing-2'],
  'Saved favorites should be deduplicated and validated'
);
values.set('hanouti-favorite-listings', '{invalid');
assertEqual(readFavoriteListingIds(storage), [], 'Malformed saved data should be ignored safely');

console.log('ALL LOCAL FAVORITES TESTS PASSED');
