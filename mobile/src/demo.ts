import type { Product } from './catalog';

// Clearly marked example products, using category photographs from the storefront.
// Prices are illustrative and cannot be submitted as an actual order.
export const demoProducts: Product[] = [
  {id:'demo-sago', name:'Mango Sago', category:'Sago', description:'Krämig filippinsk dessert med mango och sagopärlor.', priceIncludingVat:55, unavailable:false},
  {id:'demo-ube', name:'Ube Cake', category:'Ube cake', description:'Lila ube-kaka med fyllig smak.', priceIncludingVat:65, unavailable:false},
  {id:'demo-pancit', name:'Pancit', category:'Pancit', description:'Filippinska nudlar och grönsaker.', priceIncludingVat:139, unavailable:false},
  {id:'demo-float', name:'Mango Float', category:'Floats', description:'En dessert med lager av mango, kräm och kex.', priceIncludingVat:50, unavailable:false},
];
