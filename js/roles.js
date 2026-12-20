// Rollen des Basisspiels und der Erweiterung Neumond.
// fixed: immer dabei (nicht abwählbar). canDie: kann im Menü als tot markiert werden (hat eigene Schritte). note: Unterzeile beim Ankreuzen.
export const ROLES = [
  { id: 'werwolf', name: 'Werwölfe', icon: '🐺', mode: 'standard', fixed: true },
  { id: 'seherin', name: 'Seherin', icon: '🔮', mode: 'standard', canDie: true },
  { id: 'hexe', name: 'Hexe', icon: '🧪', mode: 'standard', canDie: true },
  { id: 'jaeger', name: 'Jäger', icon: '🏹', mode: 'standard', canDie: true },
  { id: 'amor', name: 'Amor', icon: '💘', mode: 'standard' },
  { id: 'dieb', name: 'Dieb', icon: '🃏', mode: 'standard' },
  { id: 'maedchen', name: 'Mädchen', icon: '👧', mode: 'standard', note: 'blinzelt bei den Werwölfen, kein eigener Schritt' },
  { id: 'hauptmann', name: 'Bürgermeister', icon: '🎩', mode: 'standard' },
  { id: 'heiler', name: 'Heiler', icon: '🩺', mode: 'neumond', canDie: true },
  { id: 'floetenspieler', name: 'Flötenspieler', icon: '🎶', mode: 'neumond', canDie: true },
  { id: 'alter', name: 'Der Alte', icon: '👴', mode: 'neumond', canDie: true },
  { id: 'suendenbock', name: 'Sündenbock', icon: '🐐', mode: 'neumond', canDie: true },
  { id: 'dorfdepp', name: 'Dorfdepp', icon: '🤪', mode: 'neumond', canDie: true },
];

export function rolesForMode(mode) {
  return ROLES.filter((r) => r.mode === 'standard' || mode === 'neumond');
}
