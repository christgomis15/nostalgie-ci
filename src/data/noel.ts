// Habillage « Noël / fêtes de fin d'année » du site.
// Actif entre `debut` et `fin` si `valide` est à true : guirlande sous le
// menu, bonnet sur le logo, neige et boules dans le hero de l'accueil,
// message de fêtes dans le hero et le pied de page.
// Le site reprend son apparence normale tout seul après `fin`.
// Aperçu (sans rien mettre en ligne) : /apercu-noel

export const NOEL = {
  // true = affiché sur tout le site
  valide: false,
  // Heure d'Abidjan = UTC
  debut: '2026-12-01T00:00:00Z',
  fin: '2027-01-07T00:00:00Z',
  // À partir de cette date, le message passe à « Bonne année »
  nouvelAn: '2027-01-01T00:00:00Z',
  messages: {
    noel: { court: 'Joyeuses fêtes', long: 'Toute l’équipe de Nostalgie vous souhaite de joyeuses fêtes de fin d’année' },
    an: { court: 'Bonne année 2027', long: 'Toute l’équipe de Nostalgie vous souhaite une bonne et heureuse année 2027' },
  },
}

export function isNoelActive(now = Date.now()) {
  return NOEL.valide && now >= Date.parse(NOEL.debut) && now < Date.parse(NOEL.fin)
}

export function noelMessage(now = Date.now()) {
  return now >= Date.parse(NOEL.nouvelAn) ? NOEL.messages.an : NOEL.messages.noel
}

// Script exécuté dans <head> avant l'affichage : ajoute la classe `noel`
// sur <html> pendant la période (pas de clignotement au chargement).
export const NOEL_HEAD_SCRIPT = `(function(){var n=Date.now();if(${NOEL.valide}&&n>=${Date.parse(NOEL.debut)}&&n<${Date.parse(NOEL.fin)})document.documentElement.classList.add('noel')})()`
