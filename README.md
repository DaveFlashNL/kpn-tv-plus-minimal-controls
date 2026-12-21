# KPN TV+ minimal controls

Tampermonkey / Greasemonkey userscript voor de KPN TV+ webplayer (`https://tv.kpn.com/*`).

## Functies
- Verwijdert de donkere waas, scrim en gradiënt-overlays over de video.
- Verbergt de *Nu & Straks*-knop en de zender-carrousel volledig.
- Houdt het midden-ondervlak vrij voor ondertiteling.
- Plaatst zenderlogo, programmatitel (zonder onnodige afkorting), subtitel, *vanaf begin kijken* en volumeregeling strak op één regel linksonder.
- Plaatst alle afspeel- en weergaveknoppen (`|<`, `-30s`, afspelen/pauzeren, `+30s`, `>|`, niet-interactieve `LIVE`-indicator, ondertiteling, instellingen, PiP en fullscreen) compact en strak uitgelijnd rechtsonder.
- Plaatst een slanke, ingezette voortgangsbalk onder de controls met de `Live`/tijd-knop direct ernaast, volledige programma begin-/eindstreepjes en een strak verticaal wit afspeelstreepje.
- Zet de terugknop strak gecentreerd linksboven.
- Herstelt dubbelklikken op de video om fullscreen aan/uit te schakelen.

## Installatie
Installeer [Tampermonkey](https://www.tampermonkey.net/) of [Greasemonkey](https://www.greasespot.net/) en installeer `kpn-minimal-controls.user.js` rechtstreeks via Greasy Fork of de Raw-URL van deze repository.

## Configuratie
Bovenin `kpn-minimal-controls.user.js` staat een `CONFIG`-blok waarmee je o.a. de positie van de terugknop, onder-/zijmarges, subtitelweergave, altijd-zichtbare controls, dubbelklik-fullscreen en center-control-modus kunt aanpassen.

## Licentie
MIT — David Daniël Wouters © 2027.
