/** Nombres de lugares turísticos para los destinos (solo presentación). */
const PLACES_ES = [
  "Hotel", "Catedral", "Museo de Arte", "Plaza Mayor", "Mirador", "Mercado Central", "Teatro Municipal",
  "Jardín Botánico", "Puente Viejo", "Castillo", "Biblioteca", "Acuario", "Estadio", "Galería",
  "Barrio Chino", "Faro", "Zoológico", "Universidad", "Café Histórico", "Ópera", "Planetario",
  "Monasterio", "Feria Artesanal", "Malecón",
];
const PLACES_EN = [
  "Hotel", "Cathedral", "Art Museum", "Main Square", "Lookout", "Central Market", "City Theatre",
  "Botanical Garden", "Old Bridge", "Castle", "Library", "Aquarium", "Stadium", "Gallery",
  "Chinatown", "Lighthouse", "Zoo", "University", "Historic Café", "Opera", "Planetarium",
  "Monastery", "Craft Fair", "Boardwalk",
];

export function placeName(index: number, es: boolean): string {
  const list = es ? PLACES_ES : PLACES_EN;
  return list[index] ?? `${es ? "Lugar" : "Place"} ${index}`;
}
