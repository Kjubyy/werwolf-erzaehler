// Rollen des Basisspiels und der Erweiterung Neumond.
// fixed: immer dabei (nicht abwählbar). canDie: kann im Menü als tot markiert werden (hat eigene Schritte). note: Unterzeile beim Ankreuzen.
export const ROLES = [
  { id: 'werwolf', name: 'Werwölfe', art: 'werwolf', mode: 'standard', fixed: true },
  { id: 'seherin', name: 'Seherin', art: 'seherin', mode: 'standard', canDie: true },
  { id: 'hexe', name: 'Hexe', art: 'hexe', mode: 'standard', canDie: true },
  { id: 'jaeger', name: 'Jäger', art: 'jaeger', mode: 'standard', canDie: true },
  { id: 'amor', name: 'Amor', art: 'amor', mode: 'standard' },
  { id: 'dieb', name: 'Dieb', art: 'dieb', mode: 'standard' },
  { id: 'maedchen', name: 'Mädchen', art: 'maedchen', mode: 'standard', note: 'blinzelt bei den Werwölfen, kein eigener Schritt' },
  { id: 'hauptmann', name: 'Bürgermeister', art: 'buergermeister', mode: 'standard' },
  { id: 'heiler', name: 'Heiler', art: 'heiler', mode: 'neumond', canDie: true },
  { id: 'floetenspieler', name: 'Flötenspieler', art: 'floete', mode: 'neumond', canDie: true },
  { id: 'alter', name: 'Der Alte', art: 'alter', mode: 'neumond', canDie: true },
  { id: 'suendenbock', name: 'Sündenbock', art: 'suendenbock', mode: 'neumond', canDie: true },
  { id: 'dorfdepp', name: 'Dorfdepp', art: 'dorfdepp', mode: 'neumond', canDie: true },
];

export function rolesForMode(mode) {
  return ROLES.filter((r) => r.mode === 'standard' || mode === 'neumond');
}
