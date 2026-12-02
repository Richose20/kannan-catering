// Photographs taken from the approved master UI reference (assets/img). Admin-uploaded images (imageUrl) always take priority.
export const IMG = {
  heroThali: require('../assets/img/hero-thali.jpg'),
  veg: require('../assets/img/veg-card.jpg'),
  nonVeg: require('../assets/img/nonveg-card.jpg'),
  lunch: require('../assets/img/pkg-lunch.jpg'),
  dinner: require('../assets/img/pkg-dinner.jpg'),
  idli: require('../assets/img/pkg-idli.jpg'),
  biryani: require('../assets/img/special-biryani.jpg'),
  vegHero: require('../assets/img/veg-hero.jpg'),
  nonVegHero: require('../assets/img/nonveg-hero.jpg'),
  nvSlides: [require('../assets/img/nv-chicken-fry.jpg'), require('../assets/img/nv-fish-fry.jpg'), require('../assets/img/nv-crab.jpg'), require('../assets/img/nv-chicken65.jpg')],
  vSlides: [require('../assets/img/v-tiffin.jpg'), require('../assets/img/v-idli.jpg'), require('../assets/img/v-vada.jpg'), require('../assets/img/v-curd.jpg'), require('../assets/img/v-poori.jpg')],
  flowers: [require('../assets/img/flowers/fl0.png'), require('../assets/img/flowers/fl1.png'), require('../assets/img/flowers/fl2.png')],
  petals: [require('../assets/img/flowers/pt0.png'), require('../assets/img/flowers/pt1.png'), require('../assets/img/flowers/pt2.png'), require('../assets/img/flowers/pt3.png'), require('../assets/img/flowers/pt4.png'), require('../assets/img/flowers/pt5.png')],
  smoke: [require('../assets/img/smoke1.png'), require('../assets/img/smoke2.png'), require('../assets/img/smoke3.png')],
  mandapam: require('../assets/img/mandapam.jpg'),
  jasmineCorner: require('../assets/img/jasmine-corner.jpg'),
  splashDesign: require('../assets/img/splash-design.jpg'),
  splashGarland: require('../assets/img/splash-garland.jpg'),
  splashLotus: require('../assets/img/splash-lotus.jpg'),
};
export function defaultPhoto(category: string | null | undefined, foodType: 'veg' | 'non_veg', id = 0) {
  if (foodType === 'non_veg' || category === 'non_veg') return IMG.biryani;
  switch (category) {
    case 'breakfast': case 'evening_tiffin': case 'snacks': return IMG.idli;
    case 'lunch': return IMG.lunch;
    case 'dinner': return id % 2 ? IMG.dinner : IMG.lunch;
    case 'seemantham': return IMG.dinner;
    case 'combo': return IMG.heroThali;
    default: return IMG.veg;
  }
}
