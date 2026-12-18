const en = {
  pages: 'Pages', contents: 'Contents', search: 'Search', saved: 'Saved',
  searchPlaceholder: 'Search or article number', toggleSide: 'Show or hide the side panel',
  first: 'First page', previous: 'Previous page', next: 'Next page', last: 'Last page', page: 'Page', of: 'of',
  zoomIn: 'Zoom in', zoomOut: 'Zoom out', fit: 'Fit', single: 'Single page', spread: 'Double page',
  save: 'Save page', unsave: 'Remove from saved pages', copyLink: 'Copy link to this page', copied: 'Link copied',
  print: 'Print', printSaved: 'Print saved pages', fullscreen: 'Full screen', close: 'Close',
  articles: 'Articles on this page', articlesMany: 'Articles on these pages', noArticles: 'No articles on this page', openArticles: 'Articles',
  open: 'View article', add: 'Add to cart', quantity: 'Quantity', other: 'More articles', article: 'Article',
  noContents: 'This document has no table of contents.', noSaved: 'Nothing saved yet. Save pages with the star.',
  searching: 'Searching …', result: 'result', results: 'results', noResults: 'Nothing found.', searchFailed: 'Not all pages could be searched. Please try again.', contentsFailed: 'The table of contents could not be loaded.', loading: 'Loading …',
  errorLoad: 'The document could not be loaded.', errorForbidden: 'You cannot view this document.', retry: 'Try again',
  document: 'Document',
  number: 'Art. no.', openHint: 'Price, availability, order', searchCatalogue: 'Search the catalogue', searchCatalogueHint: 'all pages with this number',
  addShort: 'Add', addAll: 'Add all to cart', addedAll: 'Added to the cart', savePages: 'Save pages', pagesSaved: 'Pages saved',
  listRight: 'List on the right', listBottom: 'List below', count: 'articles',
}
type Messages = typeof en

const de: Messages = {
  pages: 'Seiten', contents: 'Inhalt', search: 'Suche', saved: 'Merkliste',
  searchPlaceholder: 'Suche oder Artikelnummer', toggleSide: 'Seitenleiste ein- oder ausblenden',
  first: 'Erste Seite', previous: 'Vorherige Seite', next: 'Nächste Seite', last: 'Letzte Seite', page: 'Seite', of: 'von',
  zoomIn: 'Vergrößern', zoomOut: 'Verkleinern', fit: 'Ganze Seite', single: 'Einzelseite', spread: 'Doppelseite',
  save: 'Seite merken', unsave: 'Von der Merkliste nehmen', copyLink: 'Link zu dieser Seite kopieren', copied: 'Link kopiert',
  print: 'Drucken', printSaved: 'Gemerkte Seiten drucken', fullscreen: 'Vollbild', close: 'Schließen',
  articles: 'Artikel auf dieser Seite', articlesMany: 'Artikel auf diesen Seiten', noArticles: 'Keine Artikel auf dieser Seite', openArticles: 'Artikel',
  open: 'Zum Artikel', add: 'In den Warenkorb', quantity: 'Menge', other: 'Weitere Artikel', article: 'Artikel',
  noContents: 'Dieses Dokument hat kein Inhaltsverzeichnis.', noSaved: 'Noch nichts gemerkt. Seiten mit dem Stern merken.',
  searching: 'Suche läuft …', result: 'Treffer', results: 'Treffer', noResults: 'Nichts gefunden.', searchFailed: 'Nicht alle Seiten konnten durchsucht werden. Bitte erneut versuchen.', contentsFailed: 'Das Inhaltsverzeichnis konnte nicht geladen werden.', loading: 'Wird geladen …',
  errorLoad: 'Das Dokument konnte nicht geladen werden.', errorForbidden: 'Sie können dieses Dokument nicht ansehen.', retry: 'Erneut versuchen',
  document: 'Dokument',
  number: 'Art.-Nr.', openHint: 'Preis, Verfügbarkeit, Warenkorb', searchCatalogue: 'Im Katalog suchen', searchCatalogueHint: 'alle Seiten mit dieser Nummer',
  addShort: 'Hinzufügen', addAll: 'Alle in den Warenkorb', addedAll: 'In den Warenkorb gelegt', savePages: 'Seiten merken', pagesSaved: 'Seiten gemerkt',
  listRight: 'Liste rechts', listBottom: 'Liste unten', count: 'Artikel',
}

export function messages(lang: string | null | undefined): Messages {
  return (lang || '').toLowerCase().startsWith('de') ? de : en
}
export type { Messages }
