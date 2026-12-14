// Menu and editor strings. One line per key: French, English, Spanish, German.
(() => {
  const LANGS = { fr: 'Français', en: 'English', es: 'Español', de: 'Deutsch' };
  const TABLE = {
    title: ['Mon casier', 'My locker', 'Mi taquilla', 'Mein Spind'],
    enable: ['Activer', 'Enable', 'Activar', 'Aktivieren'],
    lang: ['Langue', 'Language', 'Idioma', 'Sprache'],
    character: ['Personnage', 'Character', 'Personaje', 'Figur'],
    runner: ['Mon coureur', 'My runner', 'Mi corredor', 'Mein Läufer'],
    runnerOriginal: ['Image d’origine', 'Original image', 'Imagen original', 'Originalbild'],
    runnerChosen: ['Ton image est choisie', 'Your image is selected', 'Tu imagen está elegida', 'Dein Bild ist ausgewählt'],
    runnerPick: ['Choisir un skin', 'Choose a skin', 'Elegir un aspecto', 'Skin auswählen'],
    runnerExport: ['Exporter le gabarit', 'Export the template', 'Exportar la plantilla', 'Vorlage exportieren'],
    remove: ['Retirer', 'Remove', 'Quitar', 'Entfernen'],
    blocky: ['Modèle Minecraft', 'Minecraft model', 'Modelo Minecraft', 'Minecraft-Modell'],
    blockyOff: ['Coureur normal', 'Normal runner', 'Corredor normal', 'Normaler Läufer'],
    blockyOn: ['Ta skin remplace le coureur', 'Your skin replaces the runner', 'Tu skin sustituye al corredor', 'Dein Skin ersetzt den Läufer'],
    blockyPick: ['Choisir une skin 64 × 64', 'Choose a 64 × 64 skin', 'Elegir un skin de 64 × 64', '64 × 64-Skin auswählen'],
    cape: ['Cape', 'Cape', 'Capa', 'Umhang'],
    myCape: ['Ma cape', 'My cape', 'Mi capa', 'Mein Umhang'],
    capeNone: ['Pas de cape', 'No cape', 'Sin capa', 'Kein Umhang'],
    capeOn: ['Ta cape est mise', 'Your cape is on', 'Llevas la capa puesta', 'Dein Umhang ist angelegt'],
    capeDefault: ['Cape par défaut', 'Default cape', 'Capa predeterminada', 'Standard-Umhang'],
    capePick: ['Choisir une image', 'Choose an image', 'Elegir una imagen', 'Bild auswählen'],
    capeAdjust: ['Ajuster', 'Adjust', 'Ajustar', 'Anpassen'],
    aura: ['Aura', 'Aura', 'Aura', 'Aura'],
    trail: ['Traînée', 'Trail', 'Estela', 'Schweif'],
    style: ['Style', 'Style', 'Estilo', 'Stil'],
    colour: ['Couleur', 'Colour', 'Color', 'Farbe'],
    none: ['Aucune', 'None', 'Ninguna', 'Ohne'],
    trailHint: ['La traînée apparaît quand ton coureur bouge les jambes.', 'The trail shows when your runner moves their legs.', 'La estela aparece cuando tu corredor mueve las piernas.', 'Der Schweif erscheint, wenn dein Läufer die Beine bewegt.'],
    accessories: ['Accessoires', 'Accessories', 'Accesorios', 'Zubehör'],
    otherTextures: ['Autres textures', 'Other textures', 'Otras texturas', 'Weitere Texturen'],
    searching: ['Recherche…', 'Searching…', 'Buscando…', 'Suche läuft…'],
    refresh: ['Actualiser', 'Refresh', 'Actualizar', 'Aktualisieren'],
    importing: ['Importer', 'Import', 'Importar', 'Importieren'],
    exporting: ['Exporter', 'Export', 'Exportar', 'Exportieren'],
    applied: ['Ton image est appliquée', 'Your image is applied', 'Tu imagen está aplicada', 'Dein Bild ist angewendet'],
    'style.etincelles': ['Étincelles', 'Sparks', 'Chispas', 'Funken'],
    'style.spirale': ['Spirale', 'Spiral', 'Espiral', 'Spirale'],
    'style.flammes': ['Flammes', 'Flames', 'Llamas', 'Flammen'],
    'style.rubans': ['Rubans', 'Ribbons', 'Cintas', 'Bänder'],
    'style.poussiere': ['Poussière d’étoiles', 'Stardust', 'Polvo de estrellas', 'Sternenstaub'],
    'style.eclairs': ['Éclairs', 'Lightning', 'Rayos', 'Blitze'],
    openGame: ['Ouvre rankedsurfers.com dans cet onglet, puis recharge la page.', 'Open rankedsurfers.com in this tab, then reload the page.', 'Abre rankedsurfers.com en esta pestaña y recarga la página.', 'Öffne rankedsurfers.com in diesem Tab und lade die Seite neu.'],
    noGame: ['Jeu introuvable dans cet onglet. Recharge la page de rankedsurfers.com, puis rouvre ce menu.', 'No game found in this tab. Reload the rankedsurfers.com page, then reopen this menu.', 'No se encuentra el juego en esta pestaña. Recarga rankedsurfers.com y vuelve a abrir este menú.', 'Kein Spiel in diesem Tab gefunden. Lade rankedsurfers.com neu und öffne dieses Menü erneut.'],
    updated: ['Le jeu a été mis à jour : l’extension s’est coupée. Coche « Activer » pour réessayer.', 'The game was updated, so the extension turned itself off. Switch on “Enable” to try again.', 'El juego se ha actualizado y la extensión se ha desactivado. Pulsa «Activar» para reintentar.', 'Das Spiel wurde aktualisiert, die Erweiterung hat sich abgeschaltet. Schalte „Aktivieren“ ein, um es erneut zu versuchen.'],
    noTexture: ['Aucune texture trouvée. Attends d’être dans le lobby, puis actualise.', 'No texture found. Wait until you are in the lobby, then refresh.', 'No se ha encontrado ninguna textura. Espera a estar en el lobby y actualiza.', 'Keine Textur gefunden. Warte, bis du in der Lobby bist, und aktualisiere.'],
    badImage: ['Image illisible.', 'This image cannot be read.', 'No se puede leer la imagen.', 'Das Bild kann nicht gelesen werden.'],
    needPng: ['Il faut un PNG de {width}×{height}.', 'A {width}×{height} PNG is required.', 'Se necesita un PNG de {width}×{height}.', 'Ein PNG mit {width}×{height} ist erforderlich.'],
    errInactive: ['Active d’abord l’extension.', 'Enable the extension first.', 'Activa primero la extensión.', 'Aktiviere zuerst die Erweiterung.'],
    errNoRunner: ['Coureur introuvable : attends d’être dans le lobby.', 'Runner not found: wait until you are in the lobby.', 'No se encuentra el corredor: espera a estar en el lobby.', 'Läufer nicht gefunden: warte, bis du in der Lobby bist.'],
    errNoTexture: ['Texture introuvable : actualise la liste.', 'Texture not found: refresh the list.', 'Textura no encontrada: actualiza la lista.', 'Textur nicht gefunden: aktualisiere die Liste.'],
    editorTitle: ['Cadrer ma cape', 'Frame my cape', 'Encuadrar mi capa', 'Umhang zuschneiden'],
    editorHint: ['Glisse l’image pour la placer. Ce qui sort du cadre est rogné.', 'Drag the image into place. Anything outside the frame is cropped.', 'Arrastra la imagen para colocarla. Lo que sobresale del marco se recorta.', 'Ziehe das Bild an die richtige Stelle. Was über den Rahmen ragt, wird abgeschnitten.'],
    editorStage: ['Cadre de la cape : glisse pour déplacer, molette pour zoomer', 'Cape frame: drag to move, scroll to zoom', 'Marco de la capa: arrastra para mover, usa la rueda para ampliar', 'Umhangrahmen: ziehen zum Verschieben, Mausrad zum Zoomen'],
    zoom: ['Zoom', 'Zoom', 'Zoom', 'Zoom'],
    cover: ['Remplir', 'Fill', 'Rellenar', 'Ausfüllen'],
    contain: ['Image entière', 'Whole image', 'Imagen entera', 'Ganzes Bild'],
    turn: ['Pivoter', 'Rotate', 'Girar', 'Drehen'],
    mirror: ['Miroir', 'Mirror', 'Reflejar', 'Spiegeln'],
    background: ['Couleur du fond', 'Background colour', 'Color de fondo', 'Hintergrundfarbe'],
    shape: ['Forme sur le coureur :', 'Shape on the runner:', 'Forma sobre el corredor:', 'Form am Läufer:'],
    apply: ['Appliquer', 'Apply', 'Aplicar', 'Anwenden'],
    close: ['Fermer', 'Close', 'Cerrar', 'Schließen'],
    saved: ['Appliqué. La cape se met à jour dans quelques secondes.', 'Applied. The cape updates in a few seconds.', 'Aplicado. La capa se actualiza en unos segundos.', 'Angewendet. Der Umhang wird in wenigen Sekunden aktualisiert.'],
    chooseFirst: ['Choisis d’abord une image pour la cape.', 'Choose a cape image first.', 'Primero elige una imagen para la capa.', 'Wähle zuerst ein Bild für den Umhang.'],
  };
  const STRINGS = Object.fromEntries(Object.keys(LANGS).map((lang, i) => [lang, Object.fromEntries(Object.entries(TABLE).map(([key, row]) => [key, row[i]]))]));

  // Saved language, else the browser's, else English.
  const pick = (saved, browser = '') => [saved, browser.slice(0, 2).toLowerCase()].find((l) => Object.hasOwn(LANGS, l || '')) || 'en';
  const t = (lang, key, values = {}) => (STRINGS[lang]?.[key] ?? key).replace(/\{(\w+)\}/g, (_, name) => values[name]);

  function apply(page, lang) {
    page.documentElement.lang = lang;
    for (const element of page.querySelectorAll('[data-i18n]')) element.textContent = t(lang, element.dataset.i18n);
    for (const element of page.querySelectorAll('[data-i18n-label]')) element.setAttribute('aria-label', t(lang, element.dataset.i18nLabel));
  }

  const api = { LANGS, STRINGS, pick, t, apply };
  if (typeof module !== 'undefined') module.exports = api;
  else globalThis.RSSkinI18n = api;
})();
