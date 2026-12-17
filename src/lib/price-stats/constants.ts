// District name used for alo.bg's whole-city figures (kept apart from the
// scraper so the site can use it without loading the HTML parser).
export const cityWideName = (city: string) => `${city}, целият град`;
export const ALO_CITY_WIDE = cityWideName("Пловдив");
