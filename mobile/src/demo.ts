import type { Product } from './catalog';

// Explicit, non-orderable development examples; no claims about live stock.
export const demoProducts: Product[] = [
  { id: 'demo-ube', name: 'Ube Cheesecake', category: 'Ube cake', description: 'Krämig cheesecake med ube.', priceIncludingVat: 65, unavailable: false },
  { id: 'demo-float', name: 'Mango Float', category: 'Floats', description: 'Filippinskinspirerad dessert med mango och krämiga lager.', priceIncludingVat: 50, unavailable: false },
];
