// Versionen und „Was ist neu“: die einzige Quelle für die angezeigte Version.
// Neueste Version zuerst. Eine Version = eine Veröffentlichung für die Spieler, nicht ein Commit.
// Bei einer neuen Veröffentlichung oben einen Eintrag ergänzen; index.html und package.json ziehen mit (tests/pwa.test.js).
export const CHANGELOG = [
  {
    version: '1.5.0',
    date: '2026-12',
    title: 'Der Glühwürmchen-Pfad',
    groups: [
      {
        title: 'Aussehen',
        items: [
          'Auf breiten Bildschirmen führt ein Glühwürmchen durch die Runde: Es fliegt von Schritt zu Schritt und zieht eine leuchtende Linie hinter sich her.',
          'Die Leiste ist schlanker und ohne Kasten. Sie zeigt, was war, was gerade dran ist und was als Nächstes kommt.',
          'Es fliegt nur mit Effekten auf „Voll“, bei „Sparsam“ und „Aus“ sitzt es sofort am neuen Schritt.',
        ],
      },
    ],
  },
  {
    version: '1.4.0',
    date: '2026-12',
    title: 'Der Jäger nimmt jemanden mit',
    groups: [
      {
        title: 'Spielablauf',
        items: [
          'Stirbt der Jäger oder tippst du auf „Jäger schießt“, fragt die App, wen er mitnimmt. Die Person gilt sofort als tot, ohne Umweg über das Menü.',
          'Das geht beim Opfer, bei der Abstimmung und unter „Was ist heute passiert?“.',
        ],
      },
    ],
  },
  {
    version: '1.3.0',
    date: '2026-12',
    title: 'Siege von selbst',
    groups: [
      {
        title: 'Spielablauf',
        items: [
          'Mit Spieler-Dashboard erkennt die App den Sieg selbst, wenn bei allen Lebenden die Rolle eingetragen ist: Dorf, Werwölfe, Verliebte und Flötenspieler.',
          'Bei Opfer, Abstimmung und „Was ist heute passiert?“ führt „Spiel vorbei? Sieger wählen“ direkt zum Spielende, ohne Umweg über das Menü.',
          'Ein Fehltipp lässt sich weiter mit „Zurück ins Spiel“ zurücknehmen.',
        ],
      },
    ],
  },
  {
    version: '1.2.1',
    date: '2026-12',
    title: 'Ruhigere Nacht',
    groups: [
      {
        title: 'Aussehen',
        items: [
          'Das Licht in den Häusern flackert viel sanfter und geht seltener an und aus.',
          'Die Glühwürmchen ziehen gemächlicher und auf kleineren Bahnen.',
        ],
      },
    ],
  },
  {
    version: '1.2.0',
    date: '2026-12',
    title: 'Nach dem Spieltest',
    groups: [
      {
        title: 'Spielablauf',
        items: [
          'Hat der Heiler oder die Hexe jemanden gerettet, lebt die Person automatisch weiter. Beim Opfer steht nur, dass jemand überlebt hat, nie der Name.',
          'Bei Heiltrank und Gifttrank lässt sich eintragen, wen sie treffen.',
          'Der Flötenspieler verzaubert höchstens zwei neue Personen je Nacht. Frühere stehen als „schon verzaubert“ da.',
          'Bei der Abstimmung lässt sich nur eine Person verurteilen.',
        ],
      },
      {
        title: 'Aussehen',
        items: [
          'Startseite, Einrichtung und Spiel zeigen dieselbe Nacht, jetzt mit Sternschnuppen, wandernden Glühwürmchen und flackernden Fenstern.',
          'Am Morgen lichtet sich der Nebel, und der Mond bleibt nachts ruhig stehen.',
          'Amor hat wieder eine große Karte, und „Als Nächstes“ entfällt.',
          'Mit Effekten auf „Voll“ bewegt sich der Hintergrund auch dann, wenn das Gerät Bewegung reduziert.',
        ],
      },
      {
        title: 'Klang',
        items: [
          'Die alte Hexe ist zurück: Alle Hexen-Klänge nutzen wieder das Lachen der ersten Fassung.',
          'Der Dieb schleicht jetzt leise über knarrende Dielen.',
          'Liebende, Opfer verkünden und Ereignis ziehen haben viel weniger Bass.',
          'Amor und Der Alte stirbt haben neue Klänge.',
          'Die Klänge der Karten sind länger und blenden sanfter aus.',
        ],
      },
    ],
  },
  {
    version: '1.1.0',
    date: '2026-12',
    title: 'Kleinere Karten, klare Sperren',
    groups: [
      {
        title: 'Spielablauf',
        items: [
          'Verbrauchte Hexentränke sind ab der nächsten Nacht gesperrt. In derselben Nacht lässt sich ein Fehltipp noch zurücknehmen.',
          'Früher Gestorbene stehen bei der Abstimmung gesperrt mit Totenkopf. Korrekturen gehen über das Menü.',
        ],
      },
      {
        title: 'Aussehen',
        items: [
          'Die Karten sind 20 % kleiner.',
          'Amor zeigt ein kleines liegendes Rechteck statt der großen Karte.',
        ],
      },
    ],
  },
  {
    version: '1.0.0',
    date: '2026-12', // Monat der Veröffentlichung
    title: 'Das große Überarbeiten',
    groups: [
      {
        title: 'Klang',
        items: [
          'Neues Klangbild mit echten Tieraufnahmen aus Wald und Dorf, dazu Musik, die von Runde zu Runde dichter und bedrohlicher wird.',
          'Am Morgen kräht ein Hahn, die Hexe lacht, und viele Klänge gibt es in mehreren Fassungen, damit es nicht eintönig wird.',
          'iPhone: Mit neuerem iOS ist die App auch bei eingeschaltetem Stummschalter zu hören. Ein Schalter lässt eigene Musik aus anderen Apps weiterlaufen (dann gilt der Stummschalter wieder).',
          '„Ton aus“ spielt ohne Klänge, mit vollem Ablauf und allen Hinweisen.',
        ],
      },
      {
        title: 'Spielablauf',
        items: [
          'Mit Spieler-Dashboard steht beim Opfer die Spielerliste. Ist die Karte eines Toten noch unbekannt, fragt die App nach der aufgedeckten Karte.',
          'Verdeckte Rollen bleiben geheim: Verlauf, Chronik und Klang verraten keine Rolle, die noch nicht aufgedeckt ist.',
          'Jäger, Alter und Sündenbock bleiben am Todestag wählbar. Am Spielende stehen nur Sieger zur Wahl, die mit den Rollen möglich sind.',
          'Der Spielstand wird gesichert statt gelöscht: Beschädigtes wird repariert oder aufbewahrt, die App in einem zweiten Fenster überschreibt nichts.',
        ],
      },
      {
        title: 'Aussehen',
        items: [
          'Karten blättern weich um, vorwärts wie rückwärts. Wer als tot angetippt wird, glüht kurz auf, am Ende hebt sich die Siegerkarte.',
          'Sonne und Mond suchen sich einen freien Platz und verdecken keine Texte oder Knöpfe.',
          'Die Effekte schonen den Akku: Sie ruhen, solange das Menü offen ist oder die App im Hintergrund liegt, und laufen langsamer, wenn sich nichts tut.',
        ],
      },
      {
        title: 'Bedienung',
        items: [
          'Aufgeräumtes Menü mit Schnellaktionen, darunter „Ton aus“, und eingeklappten Einstellungen.',
          '„Nochmal“ liegt unten neben „Weiter“, in Daumenreichweite.',
          'Lautstärke-Regler verstellen sich beim Scrollen nicht mehr aus Versehen.',
        ],
      },
    ],
  },
];

export const VERSION = CHANGELOG[0].version;

const MONTHS = ['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'];

// '2026-12' → 'Dezember 2026'
export function formatMonth(date) {
  const [y, m] = date.split('-').map(Number);
  return `${MONTHS[m - 1]} ${y}`;
}

// Liste der Versionen in ein Element zeichnen (neueste zuerst)
export function renderChangelog(el, log = CHANGELOG) {
  const doc = el.ownerDocument;
  const make = (tag, cls, text) => {
    const n = doc.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  };
  el.replaceChildren(...log.map((entry) => {
    const sec = make('section', 'release');
    const head = make('h3', 'release-head');
    head.append(make('span', 'release-version', `Version ${entry.version}`), make('span', 'release-date', formatMonth(entry.date)));
    sec.append(head, make('p', 'release-title', entry.title));
    for (const g of entry.groups) {
      const ul = make('ul', 'help-list');
      for (const item of g.items) ul.append(make('li', null, item));
      sec.append(make('h4', 'release-group', g.title), ul);
    }
    return sec;
  }));
}
