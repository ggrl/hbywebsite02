// What the CMS can edit. One entry per section drives list, form and delete pages.
// Table and column names here are trusted constants and are put into SQL directly.
export const sections = {
  news: {
    table: 'news',
    title: 'Aktuelles',
    intro: 'Neuigkeiten und Hinweise für Ihre Kundinnen und Kunden. Die neueste Meldung steht oben.',
    singular: 'Die Meldung',
    noun: 'Meldung',
    newLabel: 'Neue Meldung schreiben',
    order: 'date DESC, id DESC',
    fields: [
      { name: 'title', label: 'Überschrift', type: 'text', max: 120, required: true },
      { name: 'date', label: 'Datum', type: 'date', max: 10, required: true },
      {
        name: 'body',
        label: 'Text',
        type: 'textarea',
        max: 5000,
        required: true,
        hint: 'Eine leere Zeile beginnt einen neuen Absatz.',
      },
    ],
    image: { label: 'Bild (freiwillig)', required: false },
    listTitle: 'title',
  },
  team: {
    table: 'team',
    title: 'Team',
    intro: 'Die Menschen im Salon. Die Reihenfolge hier ist auch die Reihenfolge auf der Website.',
    singular: 'Die Person',
    noun: 'Person',
    newLabel: 'Neue Person hinzufügen',
    order: 'position',
    ordered: true,
    fields: [
      { name: 'name', label: 'Name', type: 'text', max: 80, required: true },
      { name: 'role', label: 'Aufgabe', type: 'text', max: 80, required: true, hint: 'Zum Beispiel: Friseurmeisterin, Inhaberin' },
      { name: 'bio', label: 'Kurze Beschreibung', type: 'textarea', max: 400, required: true, hint: 'Zwei bis drei Sätze reichen.' },
    ],
    image: { label: 'Foto (freiwillig)', required: false },
    listTitle: 'name',
  },
  prices: {
    table: 'prices',
    title: 'Preise',
    intro: 'Die Preisliste, nach Bereichen sortiert. Ein neuer Bereich entsteht, sobald Sie einen neuen Namen eintragen.',
    singular: 'Der Preis',
    noun: 'Preis',
    newLabel: 'Neuen Preis hinzufügen',
    fields: [
      {
        name: 'category',
        label: 'Bereich',
        type: 'category',
        max: 60,
        required: true,
        hint: 'Wählen Sie einen vorhandenen Bereich oder schreiben Sie einen neuen, zum Beispiel „Damen“.',
      },
      { name: 'name', label: 'Leistung', type: 'text', max: 120, required: true, hint: 'Zum Beispiel: Waschen, Schneiden, Föhnen' },
      { name: 'price', label: 'Preis', type: 'text', max: 30, required: true, hint: 'Zum Beispiel: 45 € oder ab 60 €' },
    ],
    image: null,
    listTitle: 'name',
  },
  gallery: {
    table: 'gallery',
    title: 'Galerie',
    intro: 'Fotos Ihrer Arbeit. Die Reihenfolge hier ist auch die Reihenfolge auf der Website.',
    singular: 'Das Foto',
    noun: 'Foto',
    newLabel: 'Neues Foto hochladen',
    order: 'position',
    ordered: true,
    fields: [
      {
        name: 'alt',
        label: 'Bildbeschreibung (freiwillig)',
        type: 'text',
        max: 200,
        required: false,
        hint: 'Beschreiben Sie kurz, was zu sehen ist. Das hilft Menschen, die das Bild nicht sehen können.',
      },
    ],
    image: { label: 'Foto', required: true },
    listTitle: 'alt',
  },
};

// Categories appear in the order they were first used; prices inside in creation order.
export const PRICE_ORDER =
  '(SELECT MIN(p.id) FROM prices p WHERE p.category = prices.category), id';
