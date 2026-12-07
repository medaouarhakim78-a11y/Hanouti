import { isListingOfferActive } from '../src/utils/offers';
import { optimizeSaverBasket } from '../src/utils/saver';
import type { Listing } from '../src/types/marketplace';

const assert = (condition: boolean, message: string): void => {
  if (!condition) throw new Error(message);
};

const makeProduct = (id: string, priceDzd: number, stock = 20): Listing => ({
  id,
  storeId: `store-${id}`,
  type: 'product',
  titleAr: id,
  titleEn: id,
  descriptionAr: '',
  descriptionEn: '',
  categoryId: 'produce',
  priceDzd,
  stock,
  wilaya: '02 - الشلف',
  commune: 'الشلف وسط',
  rating: 0,
  reviewCount: 0,
  isFeatured: false,
  isSpecialOffer: false,
  isActive: true,
  createdAt: '2026-01-01T00:00:00.000Z',
});

const cheapestBasket = optimizeSaverBasket(
  [
    {
      catalogItemId: 'item-1',
      quantity: 1,
      options: [makeProduct('cheap', 2_000), makeProduct('expensive', 3_000)],
    },
  ],
  '03 - الجزائر',
  'الجزائر'
);
assert(cheapestBasket?.selections[0]?.listing.id === 'cheap', 'Select the lowest verified price');
assert(cheapestBasket?.deliveryFeeDzd === 700, 'Include the current out-of-wilaya delivery fee');
assert(cheapestBasket?.savingsDzd === 1_000, 'Compare savings against the highest eligible offer');

const deliveryAwareBasket = optimizeSaverBasket(
  [
    {
      catalogItemId: 'item-2',
      quantity: 1,
      options: [makeProduct('just-under-threshold', 7_900), makeProduct('free-delivery', 8_000)],
    },
  ],
  '03 - الجزائر',
  'الجزائر'
);
assert(
  deliveryAwareBasket?.selections[0]?.listing.id === 'free-delivery',
  'Prefer the higher item price when free delivery makes the whole basket cheaper'
);
assert(deliveryAwareBasket?.totalDzd === 8_000, 'Use the shared free-delivery threshold');

const stockAwareBasket = optimizeSaverBasket(
  [
    {
      catalogItemId: 'item-3',
      quantity: 2,
      options: [makeProduct('insufficient-stock', 500, 1), makeProduct('available-stock', 700, 2)],
    },
  ],
  '02 - الشلف',
  'الشلف وسط'
);
assert(
  stockAwareBasket?.selections[0]?.listing.id === 'available-stock',
  'Exclude offers without enough stock for the requested quantity'
);

const cartAwareBasket = optimizeSaverBasket(
  [
    {
      catalogItemId: 'item-4',
      quantity: 1,
      options: [makeProduct('cart-cheap', 500), makeProduct('cart-threshold', 1_000)],
    },
  ],
  '03 - الجزائر',
  'الجزائر',
  7_000
);
assert(
  cartAwareBasket?.selections[0]?.listing.id === 'cart-threshold',
  'Include the existing cart when optimizing the delivery threshold'
);
assert(cartAwareBasket?.deliveryFeeDzd === 0, 'Recalculate delivery using the combined cart total');
assert(optimizeSaverBasket([], '02 - الشلف', 'الشلف وسط') === null, 'Reject an empty basket');

assert(
  isListingOfferActive({ isSpecialOffer: true }, 1_000),
  'Keep unscheduled special offers active'
);
assert(
  isListingOfferActive(
    {
      isSpecialOffer: true,
      offerStartsAt: '1970-01-01T00:00:01.000Z',
      offerEndsAt: '1970-01-01T00:00:02.000Z',
    },
    1_000
  ),
  'Treat the offer start as inclusive'
);
assert(
  !isListingOfferActive(
    {
      isSpecialOffer: true,
      offerStartsAt: '1970-01-01T00:00:01.000Z',
      offerEndsAt: '1970-01-01T00:00:02.000Z',
    },
    2_000
  ),
  'Treat the offer end as exclusive'
);
assert(!isListingOfferActive({ isSpecialOffer: false }, 1_000), 'Respect the merchant offer toggle');
assert(
  !isListingOfferActive(
    { isSpecialOffer: true, offerStartsAt: 'invalid', offerEndsAt: 'also-invalid' },
    1_000
  ),
  'Do not display offers with invalid schedule timestamps'
);

console.log('ALL SAVER AND SCHEDULED OFFER TESTS PASSED');
