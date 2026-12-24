// Offline-Cache für den Werwolf-Erzähler.
// App-Shell: stale-while-revalidate. Sounds, Schrift und vendor/: nur aus dem Cache (ändern sich nie, Version über CACHE).
// Bei Änderungen an Dateien CACHE hochzählen.
const CACHE = 'werwolf-v25';
const SHELL = [
  './',
  'index.html',
  'styles.css',
  'fonts/grenze-gotisch-latin.woff2',
  'icons/sprite.svg',
  'manifest.webmanifest',
  'icons/icon.svg',
  'icons/icon-180.png',
  'icons/icon-512.png',
  'icons/icon-maskable-512.png',
  'js/app.js',
  'js/chronicle.js',
  'js/controls.js',
  'js/dashboard.js',
  'js/audio.js',
  'js/soundscape.js',
  'js/flow.js',
  'js/fx.js',
  'js/fxevents.js',
  'js/living.js',
  'js/game.js',
  'js/players.js',
  'js/storage.js',
  'js/title-scene.js',
  'js/roles.js',
  'js/slider-guard.js',
  'js/version.js',
];
// Effekt-Bibliothek: groß, ändert sich nur mit dem Dateinamen; wie Sounds einzeln und nur aus dem Cache.
const ASSETS = ['vendor/three-fx.min.js'];
const SOUNDS = [
  'sounds/nacht.mp3',
  'sounds/dieb.mp3',
  'sounds/amor.mp3',
  'sounds/liebende.mp3',
  'sounds/heiler.mp3',
  'sounds/seherin.mp3',
  'sounds/werwolf.mp3',
  'sounds/hexe.mp3',
  'sounds/floetenspieler.mp3',
  'sounds/verzauberte.mp3',
  'sounds/morgen.mp3',
  'sounds/opfer.mp3',
  'sounds/ereignis.mp3',
  'sounds/hauptmann.mp3',
  'sounds/abstimmung.mp3',
  'sounds/jaeger.mp3',
  'sounds/suendenbock.mp3',
  'sounds/dorfdepp.mp3',
  'sounds/alter.mp3',
  'sounds/bett-wolf.mp3',
  'sounds/ev-eule-1.mp3',
  'sounds/ev-eule-2.mp3',
  'sounds/ev-wolf-fern.mp3',
  'sounds/ev-hund-fern.mp3',
  'sounds/ev-wind.mp3',
  'sounds/ev-donner.mp3',
  'sounds/ev-kraehe.mp3',
  'sounds/ev-huhn.mp3',
  'sounds/ev-kuh.mp3',
  'sounds/ev-pferd.mp3',
  'sounds/ev-hahn-fern.mp3',
  'sounds/sieg-dorf.mp3',
  'sounds/sieg-werwoelfe.mp3',
  'sounds/sieg-verliebte.mp3',
  'sounds/sieg-floete.mp3',
  'sounds/atmo-nacht.mp3',
  'sounds/atmo-tag.mp3',
  'sounds/ev-eule-nah-1.mp3',
  'sounds/ev-eule-nah-2.mp3',
  'sounds/ev-eule-fern-1.mp3',
  'sounds/ev-eule-fern-2.mp3',
  'sounds/ev-unterholz-1.mp3',
  'sounds/ev-unterholz-2.mp3',
  'sounds/ev-unterholz-3.mp3',
  'sounds/ev-fuchs.mp3',
  'sounds/atmo-grillen.mp3',
  'sounds/atmo-baeume.mp3',
  'sounds/nacht-2.mp3',
  'sounds/nacht-3.mp3',
  'sounds/morgen-2.mp3',
  'sounds/morgen-3.mp3',
  'sounds/werwolf-2.mp3',
  'sounds/werwolf-3.mp3',
  'sounds/seherin-2.mp3',
  'sounds/hexe-2.mp3',
  'sounds/heiler-2.mp3',
  'sounds/opfer-2.mp3',
  'sounds/abstimmung-2.mp3',
  'sounds/floetenspieler-2.mp3',
  'sounds/verzauberte-2.mp3',
  'sounds/ev-rotkehlchen.mp3',
  'sounds/ev-amsel-warn.mp3',
  'sounds/ev-taube.mp3',
  'sounds/ev-ziege.mp3',
  'sounds/ev-schaf.mp3',
  'sounds/ev-katze.mp3',
  'sounds/ev-bussard.mp3',
  'sounds/ev-fledermaus.mp3',
  'sounds/ev-reh.mp3',
  'sounds/ev-rudel-fern.mp3',
  'sounds/ev-donner-2.mp3',
  'sounds/ev-frosch.mp3',
  'sounds/atmo-bach.mp3',
  'sounds/abstimmung-3.mp3',
  'sounds/abstimmung-4.mp3',
  'sounds/hexe-3.mp3',
  'sounds/jaeger-3.mp3',
  'sounds/jaeger-4.mp3',
  'sounds/nacht-4.mp3',
  'sounds/werwolf-4.mp3',
  'sounds/werwolf-5.mp3',
  'sounds/bett-wolf-2.mp3',
  'sounds/ev-rabe.mp3',
  'sounds/ev-fledermaus-2.mp3',
  'sounds/ev-fledermaus-3.mp3',
  'sounds/ev-knarren.mp3',
  'sounds/ev-wolf-nah.mp3',
  'sounds/ev-werwolf-fern.mp3',
  'sounds/ev-lachen-fern.mp3',
  'sounds/ev-hahn-2.mp3',
  'sounds/ev-huhn-2.mp3',
  'sounds/ev-ziege-2.mp3',
  'sounds/ev-schaf-2.mp3',
  'sounds/atmo-regen.mp3',
  'sounds/mus-nacht-0.mp3',
  'sounds/mus-nacht-1.mp3',
  'sounds/mus-nacht-2.mp3',
  'sounds/mus-nacht-3.mp3',
  'sounds/mus-tag-hell.mp3',
  'sounds/mus-tag-unruhig.mp3',
  'sounds/mus-spannung-0.mp3',
  'sounds/mus-spannung-1.mp3',
  'sounds/mus-spannung-2.mp3',
  'sounds/mus-akzent-horn.mp3',
  'sounds/mus-akzent-harfe.mp3',
  'sounds/mus-akzent-glocke.mp3',
  'sounds/mus-akzent-celli.mp3',
];

self.addEventListener('install', (e) => {
  e.waitUntil(
    caches.open(CACHE).then(async (c) => {
      // cache: 'reload' umgeht den HTTP-Cache, damit keine veralteten Dateien in die neue Version geraten.
      await c.addAll(SHELL.map((u) => new Request(u, { cache: 'reload' })));
      // Sounds einzeln: Eine fehlende Datei darf die Installation nicht abbrechen.
      await Promise.all([...SOUNDS, ...ASSETS].map((s) => c.add(new Request(s, { cache: 'reload' })).catch(() => {})));
    }),
  );
  self.skipWaiting();
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k.startsWith('werwolf-') && k !== CACHE).map((k) => caches.delete(k))),
    ),
  );
  self.clients.claim();
});

self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin) return;
  // Werkstatt-Seiten (tools/ direkt im Scope): nie cachen, nie durch die App ersetzen
  if (url.href.startsWith(new URL('tools/', self.registration.scope).href)) return;
  let update = Promise.resolve(); // Hintergrund-Aktualisierung des Caches (stale-while-revalidate)
  const answer = caches.open(CACHE).then(async (cache) => {
    const nav = e.request.mode === 'navigate';
    const cached = (await cache.match(e.request, { ignoreSearch: nav })) || (nav ? await cache.match('./index.html') : undefined);
    const immutable = url.pathname.includes('/sounds/') || url.pathname.includes('/fonts/') || url.pathname.includes('/vendor/');
    if (cached && immutable) return cached;
    const fresh = fetch(e.request);
    // Seiten mit ?… nicht doppelt cachen
    update = fresh.then((res) => (res.ok && !(nav && url.search) ? cache.put(e.request, res.clone()) : undefined)).catch(() => {});
    return cached || fresh.catch(() => cached || Response.error());
  });
  e.respondWith(answer);
  // Noch im Handler anmelden: Ein späteres waitUntil (nach der Antwort aus dem Cache) wirft InvalidStateError
  e.waitUntil(answer.then(() => update, () => {}));
});
