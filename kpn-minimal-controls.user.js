// ==UserScript==
// @name         KPN TV+ minimal controls
// @namespace    https://github.com/daveflashnl
// @version      2.4.1
// @description  Verwijdert de waas/overlay en Nu & Straks-carrousel in de KPN TV+ webplayer, plaatst zenderlogo, titel, volume en alle controls strak uitgelijnd rond een ingezette voortgangsbalk en zet de terugknop netjes linksboven.
// @author       ddMedia | DaveFlash
// @copyright    David Daniël Wouters © 2027. All rights reserved.
// @license      MIT
// @match        https://tv.kpn.com/*
// @grant        none
// @run-at       document-start
// ==/UserScript==

(function () {
    'use strict';

    const INSTANCE_KEY = '__kpnTvMinimalControlsLoaded';
    if (window[INSTANCE_KEY]) return;
    window[INSTANCE_KEY] = true;

    /**
     * Instellingen (pas gerust aan naar wens):
     *
     * - centerControlsMode:
     *     'safe-area' (standaard): zet -30s, play/pause en +30s in de safe area rechtsonder,
     *                              direct links van de overige rechter controls.
     *     'hover':                 laat ze in het midden zonder waas, alleen zichtbaar bij hover/pauze.
     *     'hidden':                verbergt -30s, play/pause en +30s volledig.
     *
     * - backButtonOffsetX / backButtonOffsetY:
     *     Verschuiving van de terugknop linksboven t.o.v. de standaard KPN-positie (in px).
     *     Standaard: -25px naar links, -45px omhoog.
     *
     * - bottomOffset / sidePaddingExtra:
     *     Extra verticale ruimte vanaf de onderkant voor het hele blok (standaard 13px)
     *     en extra zijmarge links en rechts van de controls en voortgangsbalk (standaard 25px).
     *
     * - alwaysShowControls:
     *     false (standaard): volgt KPN/Shaka's normale auto-hide gedrag.
     *     true:              houdt alle controls en de voortgangsbalk altijd zichtbaar.
     *
     * - showSubtitle:
     *     true (standaard): toont de programmasubtitel onder de titel (bv. "Nu 20:07 · 1u 30m").
     *     false:            toont alleen zenderlogo en programmatitel.
     *
     * - doubleClickFullscreen:
     *     true (standaard): dubbelklikken op de video schakelt fullscreen aan/uit.
     *     false:            schakelt dubbelklik-fullscreen uit.
     *
     * - debugSafeAreas:
     *     false (standaard): geen hulplijnen.
     *     true:              tekent subtiele stippellijnen rond beide safe areas (links 28.3% x 6.77%,
     *                        rechts 23.1% x 7.22%) ter controle.
     */
    const CONFIG = Object.freeze({
        centerControlsMode: 'safe-area',
        backButtonOffsetX: -25,
        backButtonOffsetY: -45,
        bottomOffset: 13,
        sidePaddingExtra: 25,
        alwaysShowControls: false,
        showSubtitle: true,
        doubleClickFullscreen: true,
        debugSafeAreas: false,
    });

    const num = (value, fallback) => (Number.isFinite(value) ? value : fallback);
    const BACK_X = num(CONFIG.backButtonOffsetX, -25);
    const BACK_Y = num(CONFIG.backButtonOffsetY, -45);
    const BOTTOM_OFFSET = num(CONFIG.bottomOffset, 13);
    const SIDE_EXTRA = num(CONFIG.sidePaddingExtra, 25);
    const CENTER_MODE = ['safe-area', 'hover', 'hidden'].includes(CONFIG.centerControlsMode)
        ? CONFIG.centerControlsMode
        : 'safe-area';

    const STYLE_ID = 'kpn-minimal-controls-style';
    const ROOT_CLASS = 'kpn-mc-active';
    const SCOPE = `html.${ROOT_CLASS} .shaka-controls-container`;
    const SAFE_SCOPE = `html.${ROOT_CLASS}.kpn-mc-center-safe-area .shaka-controls-container`;

    const VAR_META_MAX_W = '--kpn-mc-meta-max-w';
    const VAR_LEFT_OFFSET = '--kpn-mc-left-controls-offset';
    const VAR_CENTER_RIGHT = '--kpn-mc-center-right';
    const VAR_PLAY_RIGHT = '--kpn-mc-play-right';
    const VAR_SEEK_RESERVE = '--kpn-mc-seek-right-reserve';

    const CSS = `
        :root {
            /* Safe areas uit ontwerp (2560x1440 / 5120x2880 retina) */
            --kpn-mc-left-max-w: 28.3vw;
            --kpn-mc-left-safe-h: 6.77vh;
            --kpn-mc-right-max-w: 23.1vw;
            --kpn-mc-right-safe-h: 7.22vh;

            /* Configureerbare offsets */
            --kpn-mc-back-x: ${BACK_X}px;
            --kpn-mc-back-y: ${BACK_Y}px;
            --kpn-mc-bottom-lift: ${BOTTOM_OFFSET}px;
            --kpn-mc-side-extra: ${SIDE_EXTRA}px;

            /* Voortgangsbalk & zijmarges */
            --kpn-mc-pad-x: calc(clamp(12px, 0.9vw, 22px) + var(--kpn-mc-side-extra));
            --kpn-mc-right-icon-nudge: clamp(4px, 0.27vw, 7px);
            --kpn-mc-seek-bottom: calc(clamp(7px, 0.78vh, 12px) + var(--kpn-mc-bottom-lift) - 6px);
            --kpn-mc-seek-h: clamp(4px, 0.35vh, 5px);
            --kpn-mc-seek-h-hover: clamp(7px, 0.6vh, 9px);
            --kpn-mc-seek-right-reserve: 42px;

            /* Controls-rij (compacter, -3px kleinere knoppen, uniforme onderlinge afstand) */
            --kpn-mc-row-bottom: calc(var(--kpn-mc-seek-bottom) + var(--kpn-mc-seek-h) + 8px);
            --kpn-mc-row-h: clamp(36px, 3.45vh, 50px);
            --kpn-mc-gap: clamp(2px, 0.18vw, 4px);
            --kpn-mc-center-gap: clamp(2px, 0.18vw, 4px);
            --kpn-mc-btn: clamp(24px, 1.35vw, 31px);
            --kpn-mc-back-btn: clamp(35px, 1.52vw, 39px);
            --kpn-mc-icon: clamp(15px, 0.92vw, 22px);
            --kpn-mc-vol-w: clamp(68px, 4.2vw, 104px);

            /* Dynamische metingen (overschreven door JS, met veilige CSS-fallbacks) */
            --kpn-mc-meta-max-w: 55vw;
            --kpn-mc-left-controls-offset: clamp(210px, 16vw, 420px);
            --kpn-mc-center-right: clamp(200px, 11.5vw, 265px);
            --kpn-mc-play-right: calc(var(--kpn-mc-center-right) + var(--kpn-mc-btn) + var(--kpn-mc-center-gap));

            --kpn-mc-text-shadow: 0 1px 3px rgba(0, 0, 0, 0.95), 0 0 8px rgba(0, 0, 0, 0.55);
        }

        /* =========================================================================
         * 1. Verwijder waas, scrim en gradiënt-overlays over de video
         * ========================================================================= */
        ${SCOPE} .shaka-scrim-container {
            display: none !important;
            opacity: 0 !important;
            visibility: hidden !important;
            background: transparent !important;
            background-image: none !important;
            pointer-events: none !important;
        }

        ${SCOPE},
        ${SCOPE}::before,
        ${SCOPE}::after,
        ${SCOPE} .shaka-bottom-controls,
        ${SCOPE} .shaka-bottom-controls::before,
        ${SCOPE} .shaka-bottom-controls::after,
        ${SCOPE} .shaka-controls-button-panel,
        ${SCOPE} .shaka-controls-button-panel::before,
        ${SCOPE} .shaka--overlay-controls,
        ${SCOPE} .shaka--overlay-controls::before,
        ${SCOPE} .shaka--overlay-controls::after,
        ${SCOPE} .shaka--overlayitems-element,
        ${SCOPE} .shaka--overlayitems-element::before,
        ${SCOPE} .shaka--overlayitems-element::after,
        ${SCOPE} .shaka--metadata-element,
        ${SCOPE} .shaka--metadata-element::before,
        ${SCOPE} .player-metadata,
        ${SCOPE} .shakaplayer--center-controls-element {
            background: transparent !important;
            background-image: none !important;
            box-shadow: none !important;
            backdrop-filter: none !important;
            -webkit-backdrop-filter: none !important;
        }

        /* =========================================================================
         * 2. Verberg "Nu & Straks"-knop, carrousel en oude spacers volledig
         * ========================================================================= */
        ${SCOPE} .shaka--carousel,
        ${SCOPE} .shaka--carousel-container,
        ${SCOPE} .player-carousel,
        ${SCOPE} .carousel-button,
        ${SCOPE} .shaka-controls-button-panel .shaka-spacer,
        ${SCOPE} .shaka-pip-button .shaka-overflow-button-label {
            display: none !important;
            visibility: hidden !important;
            opacity: 0 !important;
            width: 0 !important;
            height: 0 !important;
            max-height: 0 !important;
            margin: 0 !important;
            padding: 0 !important;
            overflow: hidden !important;
            pointer-events: none !important;
        }

        /* =========================================================================
         * 3. Basiscontainers — video blijft 100% vrij en klikbaar
         * ========================================================================= */
        ${SCOPE} {
            position: absolute !important;
            inset: 0 !important;
            width: 100% !important;
            height: 100% !important;
            margin: 0 !important;
            padding: 0 !important;
            transform: none !important;
            pointer-events: none !important;
        }

        ${SCOPE} .shaka-bottom-controls {
            position: absolute !important;
            inset: auto 0 0 0 !important;
            width: 100% !important;
            height: auto !important;
            min-height: 0 !important;
            margin: 0 !important;
            padding: 0 !important;
            display: block !important;
            overflow: visible !important;
            transform: none !important;
            pointer-events: none !important;
            z-index: auto !important;
        }

        /* Laat padding van .shaka--overlayitems-element intact zodat .player-back-button
           zijn oorspronkelijke KPN-ankerpunt behoudt; z-index: auto voorkomt stacking-context traps */
        ${SCOPE} .shaka--overlay-controls,
        ${SCOPE} .shaka--overlayitems-element {
            position: absolute !important;
            inset: 0 !important;
            width: 100% !important;
            height: 100% !important;
            margin: 0 !important;
            transform: none !important;
            overflow: visible !important;
            pointer-events: none !important;
            z-index: auto !important;
        }

        ${SCOPE} .shaka--overlay-controls {
            padding: 0 !important;
        }

        /* Altijd-zichtbaar optie (CONFIG.alwaysShowControls = true) */
        html.${ROOT_CLASS}.kpn-mc-always-show .shaka-controls-container,
        html.${ROOT_CLASS}.kpn-mc-always-show .shaka-controls-container .shaka-bottom-controls,
        html.${ROOT_CLASS}.kpn-mc-always-show .shaka-controls-container .shaka-controls-button-panel,
        html.${ROOT_CLASS}.kpn-mc-always-show .shaka-controls-container .shaka--metadata-element,
        html.${ROOT_CLASS}.kpn-mc-always-show .shaka-controls-container .shaka-current-time,
        html.${ROOT_CLASS}.kpn-mc-always-show .shaka-controls-container .shaka-seek-bar-container,
        html.${ROOT_CLASS}.kpn-mc-always-show .shaka-controls-container .shaka-seek-bar,
        html.${ROOT_CLASS}.kpn-mc-always-show .shaka-controls-container .shaka--overlay-controls,
        html.${ROOT_CLASS}.kpn-mc-always-show .shaka-controls-container .shaka--overlayitems-element,
        html.${ROOT_CLASS}.kpn-mc-always-show .shaka-controls-container .player-back-button,
        html.${ROOT_CLASS}.kpn-mc-always-show.kpn-mc-center-safe-area .shaka-controls-container .shakaplayer--center-controls-element,
        html.${ROOT_CLASS}.kpn-mc-always-show.kpn-mc-center-safe-area .shaka-controls-container .shakaplayer--center-controls-element > button:not([disabled]),
        html.${ROOT_CLASS}.kpn-mc-always-show.kpn-mc-center-safe-area .shaka-controls-container .shaka-play-button-container,
        html.${ROOT_CLASS}.kpn-mc-always-show.kpn-mc-center-safe-area .shaka-controls-container .shaka-play-button {
            opacity: 1 !important;
            visibility: visible !important;
        }

        html.${ROOT_CLASS}.kpn-mc-always-show.kpn-mc-center-safe-area .shaka-controls-container .shakaplayer--center-controls-element > button[disabled] {
            visibility: visible !important;
        }

        /* =========================================================================
         * 4. Terugknop linksboven (verschoven via CONFIG.backButtonOffsetX/Y)
         * ========================================================================= */
        ${SCOPE} .player-back-button {
            width: var(--kpn-mc-back-btn) !important;
            height: var(--kpn-mc-back-btn) !important;
            min-width: var(--kpn-mc-back-btn) !important;
            min-height: var(--kpn-mc-back-btn) !important;
            padding: 0 !important;
            display: inline-flex !important;
            align-items: center !important;
            justify-content: center !important;
            translate: var(--kpn-mc-back-x) var(--kpn-mc-back-y) !important;
            pointer-events: auto !important;
            z-index: 30 !important;
        }

        /* Gedeelde strakke centrering voor .ui-icon in terugknop en -30s/+30s */
        ${SCOPE} .player-back-button .ui-icon,
        ${SCOPE} .player-back-button .ui-icon::before,
        ${SAFE_SCOPE} .shakaplayer--center-controls-element .ui-icon,
        ${SAFE_SCOPE} .shakaplayer--center-controls-element .ui-icon::before {
            position: static !important;
            inset: auto !important;
            margin: 0 !important;
            padding: 0 !important;
            transform: none !important;
            translate: none !important;
            display: inline-flex !important;
            align-items: center !important;
            justify-content: center !important;
            font-size: var(--kpn-mc-icon) !important;
            line-height: 1 !important;
            vertical-align: middle !important;
        }

        ${SCOPE} .player-back-button .ui-icon,
        ${SAFE_SCOPE} .shakaplayer--center-controls-element .ui-icon {
            width: var(--kpn-mc-icon) !important;
            height: var(--kpn-mc-icon) !important;
            background-size: contain !important;
            background-repeat: no-repeat !important;
            background-position: center center !important;
        }

        ${SCOPE} .player-back-button .ui-icon::before,
        ${SAFE_SCOPE} .shakaplayer--center-controls-element .ui-icon::before {
            width: 100% !important;
            height: 100% !important;
        }

        /* =========================================================================
         * 5. Safe area LINKSONDER — Zenderlogo & titel op één regel met volume
         * ========================================================================= */
        ${SCOPE} .shaka--metadata-element {
            position: absolute !important;
            inset: auto auto calc(var(--kpn-mc-row-bottom) + (var(--kpn-mc-row-h) / 2)) var(--kpn-mc-pad-x) !important;
            width: auto !important;
            max-width: var(--kpn-mc-meta-max-w) !important;
            height: auto !important;
            min-height: var(--kpn-mc-row-h) !important;
            margin: 0 !important;
            padding: 0 !important;
            display: flex !important;
            align-items: center !important;
            transform: none !important;
            translate: 0 50% !important;
            box-sizing: border-box !important;
            pointer-events: none !important;
            z-index: 21 !important;
        }

        ${SCOPE} .player-metadata {
            display: flex !important;
            align-items: center !important;
            gap: clamp(8px, 0.65vw, 12px) !important;
            width: auto !important;
            max-width: 100% !important;
            height: 100% !important;
            margin: 0 !important;
            padding: 0 !important;
            border: none !important;
        }

        ${SCOPE} .player-metadata__image {
            flex: 0 0 auto !important;
            display: flex !important;
            align-items: center !important;
            justify-content: center !important;
            width: auto !important;
            height: auto !important;
            min-width: 0 !important;
            margin: 0 !important;
            padding: 0 !important;
        }

        ${SCOPE} .player-metadata__image img {
            display: block !important;
            height: clamp(27px, 2.65vh, 39px) !important;
            width: auto !important;
            max-width: clamp(110px, 8.6vw, 220px) !important;
            object-fit: contain !important;
            margin: 0 !important;
            filter: drop-shadow(0 1px 2px rgba(0, 0, 0, 0.85)) !important;
        }

        ${SCOPE} .player-metadata__container {
            min-width: 0 !important;
            width: auto !important;
            max-width: 100% !important;
            flex: 0 1 auto !important;
            display: flex !important;
            flex-direction: column !important;
            justify-content: center !important;
            gap: 1px !important;
            margin: 0 !important;
            padding: 0 !important;
        }

        ${SCOPE} .player-metadata__title,
        ${SCOPE} .player-metadata__subtitle {
            width: auto !important;
            max-width: 100% !important;
            margin: 0 !important;
            padding: 0 !important;
            line-height: 1.15 !important;
            white-space: nowrap !important;
            overflow: hidden !important;
            text-overflow: ellipsis !important;
            text-shadow: var(--kpn-mc-text-shadow) !important;
        }

        ${SCOPE} .player-metadata__title {
            font-size: clamp(18px, 1.15vw, 24px) !important;
            font-weight: 600 !important;
        }

        ${SCOPE} .player-metadata__subtitle {
            font-size: clamp(15.5px, 0.85vw, 18px) !important;
            font-weight: 400 !important;
            opacity: 0.82 !important;
        }

        html.${ROOT_CLASS}.kpn-mc-hide-subtitle .shaka-controls-container .player-metadata__subtitle {
            display: none !important;
        }

        /* =========================================================================
         * 6. "Live" / tijd-knop (player-current-time-button): rechts naast balk
         * ========================================================================= */
        ${SCOPE} .shaka-current-time,
        ${SCOPE} [data-t="player-current-time-button"] {
            position: absolute !important;
            inset: auto var(--kpn-mc-pad-x) calc(var(--kpn-mc-seek-bottom) + (var(--kpn-mc-seek-h) / 2)) auto !important;
            width: auto !important;
            height: auto !important;
            min-height: 0 !important;
            margin: 0 !important;
            padding: 0 2px !important;
            display: inline-flex !important;
            align-items: center !important;
            justify-content: flex-end !important;
            font-size: clamp(11px, 0.78vw, 14px) !important;
            line-height: 1 !important;
            white-space: nowrap !important;
            text-align: right !important;
            background: transparent !important;
            border: none !important;
            transform: none !important;
            translate: 0 50% !important;
            text-shadow: var(--kpn-mc-text-shadow) !important;
            pointer-events: auto !important;
            z-index: 26 !important;
        }

        /* =========================================================================
         * 7. Controls-balk (1 regel):
         *    Links: startover, mute, volume | Rechts: LIVE, captions, settings, PiP, fullscreen
         *    Flex-spacer (::after, order: 50) houdt het ondertitel-middenvlak vrij
         * ========================================================================= */
        ${SCOPE} .shaka-controls-button-panel {
            position: absolute !important;
            inset: auto 0 var(--kpn-mc-row-bottom) 0 !important;
            width: 100% !important;
            height: var(--kpn-mc-row-h) !important;
            min-height: var(--kpn-mc-row-h) !important;
            max-height: var(--kpn-mc-row-h) !important;
            margin: 0 !important;
            /* Compenseer lege knopruimte rechts naast fullscreen-icoon zodat hij gelijk staat met "Live" */
            padding: 0 calc(var(--kpn-mc-pad-x) - var(--kpn-mc-right-icon-nudge)) 0 var(--kpn-mc-left-controls-offset) !important;
            display: flex !important;
            flex-direction: row !important;
            flex-wrap: nowrap !important;
            align-items: center !important;
            justify-content: flex-start !important;
            gap: var(--kpn-mc-gap) !important;
            box-sizing: border-box !important;
            overflow: visible !important;
            transform: none !important;
            pointer-events: none !important;
            /* Boven center-controls (24/25) zodat de settings-popup nooit achter pauze valt */
            z-index: 28 !important;
        }

        ${SCOPE} .shaka-controls-button-panel::after {
            content: "" !important;
            display: block !important;
            order: 50 !important;
            flex: 1 1 auto !important;
            min-width: 12px !important;
            height: 0 !important;
            pointer-events: none !important;
        }

        ${SCOPE} .shaka-controls-button-panel .startover               { order: 10 !important; }
        ${SCOPE} .shaka-controls-button-panel .shaka-mute-button       { order: 11 !important; translate: 0 1px !important; }
        ${SCOPE} .shaka-controls-button-panel .captions                { order: 61 !important; }
        ${SCOPE} .shaka-controls-button-panel .shaka-pip-button        { order: 63 !important; translate: 0 0.75px !important; }
        ${SCOPE} .shaka-controls-button-panel .shaka-cast-button,
        ${SCOPE} .shaka-controls-button-panel .shaka-remote-button     { order: 64 !important; }
        ${SCOPE} .shaka-controls-button-panel .shaka-fullscreen-button { order: 65 !important; }

        ${SCOPE} .shaka-controls-button-panel .settings-button {
            order: 62 !important;
            position: relative !important;
            overflow: visible !important;
            z-index: 30 !important;
        }

        ${SCOPE} .shaka-controls-button-panel .shaka-volume-bar-container {
            order: 12 !important;
            flex: 0 0 var(--kpn-mc-vol-w) !important;
            width: var(--kpn-mc-vol-w) !important;
            min-width: 56px !important;
            max-width: var(--kpn-mc-vol-w) !important;
            height: 4px !important;
            margin: 0 2px !important;
            padding: 0 !important;
            border-radius: 999px !important;
            opacity: 1 !important;
            display: flex !important;
            align-items: center !important;
            position: relative !important;
            translate: 0 0.5px !important;
            overflow: visible !important;
            pointer-events: auto !important;
            box-sizing: border-box !important;
        }

        ${SCOPE} .shaka-controls-button-panel .shaka-volume-bar {
            width: 100% !important;
            height: 18px !important;
            margin: 0 !important;
            padding: 0 !important;
            background: transparent !important;
            cursor: pointer !important;
            pointer-events: auto !important;
        }

        /* LIVE-indicator: puur niet-interactieve tekst (geen klikbare knop) */
        ${SCOPE} .shaka-controls-button-panel .liveindicator-button {
            order: 60 !important;
            flex: 0 0 auto !important;
            width: auto !important;
            height: var(--kpn-mc-btn) !important;
            margin: 0 !important;
            padding: 0 2px !important;
            display: inline-flex !important;
            align-items: center !important;
            justify-content: center !important;
            pointer-events: none !important;
            cursor: default !important;
            user-select: none !important;
        }

        ${SCOPE} .shaka-controls-button-panel .liveindicator-button button,
        ${SCOPE} .shaka-controls-button-panel .liveindicator-button button:hover,
        ${SCOPE} .shaka-controls-button-panel .liveindicator-button button:focus {
            display: inline-flex !important;
            align-items: center !important;
            justify-content: center !important;
            height: 100% !important;
            margin: 0 !important;
            padding: 0 4px !important;
            background: transparent !important;
            border: none !important;
            outline: none !important;
            box-shadow: none !important;
            pointer-events: none !important;
            cursor: default !important;
            user-select: none !important;
        }

        ${SCOPE} .shaka-controls-button-panel .liveindicator-button svg {
            display: block !important;
            width: clamp(32px, 1.8vw, 38px) !important;
            height: auto !important;
            translate: 0 2px !important;
            pointer-events: none !important;
        }

        /* Gedeelde maatvoering voor alle knoppen in het button-panel */
        ${SCOPE} .shaka-controls-button-panel .startover,
        ${SCOPE} .shaka-controls-button-panel .shaka-mute-button,
        ${SCOPE} .shaka-controls-button-panel .captions,
        ${SCOPE} .shaka-controls-button-panel .settings-button,
        ${SCOPE} .shaka-controls-button-panel .shaka-pip-button,
        ${SCOPE} .shaka-controls-button-panel .shaka-cast-button,
        ${SCOPE} .shaka-controls-button-panel .shaka-remote-button,
        ${SCOPE} .shaka-controls-button-panel .shaka-fullscreen-button {
            flex: 0 0 var(--kpn-mc-btn) !important;
            width: var(--kpn-mc-btn) !important;
            min-width: var(--kpn-mc-btn) !important;
            height: var(--kpn-mc-btn) !important;
            min-height: var(--kpn-mc-btn) !important;
            margin: 0 !important;
            padding: 0 !important;
            display: inline-flex !important;
            align-items: center !important;
            justify-content: center !important;
            box-sizing: border-box !important;
            pointer-events: auto !important;
        }

        /* Voorkom ligatuur-overflow bij traag ladend iconfont (niet op .settings-button i.v.m. popup) */
        ${SCOPE} .shaka-controls-button-panel .startover,
        ${SCOPE} .shaka-controls-button-panel .shaka-mute-button,
        ${SCOPE} .shaka-controls-button-panel .captions,
        ${SCOPE} .shaka-controls-button-panel .shaka-pip-button,
        ${SCOPE} .shaka-controls-button-panel .shaka-cast-button,
        ${SCOPE} .shaka-controls-button-panel .shaka-remote-button,
        ${SCOPE} .shaka-controls-button-panel .shaka-fullscreen-button {
            overflow: hidden !important;
            white-space: nowrap !important;
        }

        ${SCOPE} .shaka-controls-button-panel .startover > button,
        ${SCOPE} .shaka-controls-button-panel .captions > button,
        ${SCOPE} .shaka-controls-button-panel .settings-button > .menu-popup__button {
            width: 100% !important;
            height: 100% !important;
            min-width: 0 !important;
            min-height: 0 !important;
            margin: 0 !important;
            padding: 0 !important;
            display: inline-flex !important;
            align-items: center !important;
            justify-content: center !important;
            box-sizing: border-box !important;
        }

        ${SCOPE} .shaka-controls-button-panel .ui-icon,
        ${SCOPE} .shaka-controls-button-panel .ui-icon::before,
        ${SCOPE} .shaka-controls-button-panel .material-icons-round,
        ${SCOPE} .shaka-controls-button-panel .shaka-mute-button {
            font-size: var(--kpn-mc-icon) !important;
            line-height: 1 !important;
            background-size: contain !important;
            background-repeat: no-repeat !important;
            background-position: center !important;
            max-width: 100% !important;
            max-height: 100% !important;
        }

        ${SCOPE} .shaka-controls-button-panel .ui-icon {
            width: var(--kpn-mc-icon) !important;
            height: var(--kpn-mc-icon) !important;
        }

        ${SCOPE} .settings-button [class*="popup"],
        ${SCOPE} .settings-button [class*="menu"] {
            overflow: visible !important;
        }

        /* =========================================================================
         * 8. Voortgangsbalk: ingezet onder de controls, ruimte rechts voor Live/tijd
         * ========================================================================= */
        ${SCOPE} .shaka-seek-bar-container {
            position: absolute !important;
            inset: auto calc(var(--kpn-mc-pad-x) + var(--kpn-mc-seek-right-reserve)) var(--kpn-mc-seek-bottom) var(--kpn-mc-pad-x) !important;
            width: auto !important;
            max-width: none !important;
            height: var(--kpn-mc-seek-h) !important;
            margin: 0 !important;
            padding: 0 !important;
            border-radius: 999px !important;
            overflow: visible !important;
            transform: none !important;
            pointer-events: auto !important;
            /* Onder button-panel (28) en center-controls (24/25) zodat de hover-zone geen knopklikken onderschept */
            z-index: 22 !important;
            transition: height 0.14s ease !important;
        }

        ${SCOPE} .shaka-seek-bar-container::before {
            content: "" !important;
            position: absolute !important;
            inset: -5px 0 -6px 0 !important;
            background: transparent !important;
        }

        ${SCOPE} .shaka-seek-bar-container:hover,
        ${SCOPE} .shaka-seek-bar-container:has(.shaka-seek-bar:focus-visible) {
            height: var(--kpn-mc-seek-h-hover) !important;
        }

        /* Programma start/eind-streepjes en ad-markers: altijd over de volledige hoogte van de balk */
        ${SCOPE} .shaka-ad-markers {
            position: absolute !important;
            inset: 0 !important;
            width: 100% !important;
            height: 100% !important;
            background-size: 100% 100% !important;
            border-radius: 999px !important;
            overflow: hidden !important;
            pointer-events: none !important;
            z-index: 1 !important;
        }

        ${SCOPE} .shaka-seek-bar-container :not(input):not([class*="tooltip"]):not([class*="tooltip"] *) {
            top: 0 !important;
            bottom: 0 !important;
            height: 100% !important;
            min-height: 100% !important;
            max-height: none !important;
            margin-top: 0 !important;
            margin-bottom: 0 !important;
            pointer-events: none !important;
        }

        ${SCOPE} .shaka-seek-bar-container > :not(input):not([class*="tooltip"]) {
            z-index: 1 !important;
        }

        ${SCOPE} .shaka-seek-bar-container :not(input):not([class*="tooltip"]):not([class*="tooltip"] *)::before,
        ${SCOPE} .shaka-seek-bar-container :not(input):not([class*="tooltip"]):not([class*="tooltip"] *)::after {
            top: 0 !important;
            bottom: 0 !important;
            height: 100% !important;
            max-height: none !important;
        }

        /* Afspeelpositie-indicator op de voortgangsbalk: strak verticaal streepje i.p.v. bolletje */
        ${SCOPE} .shaka-seek-bar {
            position: absolute !important;
            inset: 0 !important;
            width: 100% !important;
            height: 100% !important;
            margin: 0 !important;
            padding: 0 !important;
            transform: none !important;
            translate: none !important;
            -webkit-appearance: none !important;
            appearance: none !important;
            background: transparent !important;
            cursor: pointer !important;
            pointer-events: auto !important;
            z-index: 2 !important;
        }

        ${SCOPE} .shaka-seek-bar:focus:not(:focus-visible) {
            outline: none !important;
        }

        ${SCOPE} .shaka-seek-bar::-webkit-slider-runnable-track {
            -webkit-appearance: none !important;
            appearance: none !important;
            width: 100% !important;
            height: 100% !important;
            background: transparent !important;
            border: none !important;
            box-shadow: none !important;
        }

        ${SCOPE} .shaka-seek-bar::-webkit-slider-thumb {
            -webkit-appearance: none !important;
            appearance: none !important;
            width: 3px !important;
            height: calc(var(--kpn-mc-seek-h) + 6px) !important;
            margin: -3px 0 0 0 !important;
            padding: 0 !important;
            transform: none !important;
            translate: none !important;
            border: none !important;
            border-radius: 999px !important;
            background: #ffffff !important;
            box-shadow: 0 0 4px rgba(0, 0, 0, 0.9) !important;
            cursor: pointer !important;
            transition: width 0.14s ease, height 0.14s ease !important;
        }

        ${SCOPE} .shaka-seek-bar-container:hover .shaka-seek-bar::-webkit-slider-thumb,
        ${SCOPE} .shaka-seek-bar-container:has(.shaka-seek-bar:focus-visible) .shaka-seek-bar::-webkit-slider-thumb {
            width: 4px !important;
            height: calc(var(--kpn-mc-seek-h-hover) + 6px) !important;
            margin-top: -3px !important;
        }

        ${SCOPE} .shaka-seek-bar::-moz-range-track {
            width: 100% !important;
            height: 100% !important;
            background: transparent !important;
            border: none !important;
            box-shadow: none !important;
        }

        ${SCOPE} .shaka-seek-bar::-moz-range-thumb {
            width: 3px !important;
            height: calc(var(--kpn-mc-seek-h) + 6px) !important;
            margin: 0 !important;
            padding: 0 !important;
            transform: none !important;
            translate: none !important;
            border: none !important;
            border-radius: 999px !important;
            background: #ffffff !important;
            box-shadow: 0 0 4px rgba(0, 0, 0, 0.9) !important;
            cursor: pointer !important;
            transition: width 0.14s ease, height 0.14s ease !important;
        }

        ${SCOPE} .shaka-seek-bar-container:hover .shaka-seek-bar::-moz-range-thumb,
        ${SCOPE} .shaka-seek-bar-container:has(.shaka-seek-bar:focus-visible) .shaka-seek-bar::-moz-range-thumb {
            width: 4px !important;
            height: calc(var(--kpn-mc-seek-h-hover) + 6px) !important;
        }

        ${SCOPE} .shaka-seek-bar--tooltip {
            top: auto !important;
            bottom: calc(var(--kpn-mc-seek-bottom) + var(--kpn-mc-seek-h-hover) + 8px) !important;
            pointer-events: none !important;
            z-index: 40 !important;
        }

        ${SCOPE} .shaka-ad-controls {
            position: absolute !important;
            inset: auto var(--kpn-mc-pad-x) calc(var(--kpn-mc-row-bottom) + var(--kpn-mc-row-h) + 12px) auto !important;
            margin: 0 !important;
            pointer-events: none !important;
            z-index: 21 !important;
        }

        /* =========================================================================
         * 9. Center controls (-30s, play/pause, +30s)
         * ========================================================================= */

        /* --- Modus A: 'safe-area' (standaard) — rechtsonder links van LIVE..fullscreen --- */
        ${SAFE_SCOPE} .shakaplayer--center-controls-element {
            position: absolute !important;
            inset: auto var(--kpn-mc-center-right) var(--kpn-mc-row-bottom) auto !important;
            width: auto !important;
            height: var(--kpn-mc-row-h) !important;
            margin: 0 !important;
            padding: 0 !important;
            display: flex !important;
            flex-direction: row !important;
            align-items: center !important;
            justify-content: flex-end !important;
            gap: var(--kpn-mc-center-gap) !important;
            transform: none !important;
            pointer-events: none !important;
            z-index: 24 !important;
        }

        ${SAFE_SCOPE} #play-button-placeholder {
            display: block !important;
            flex: 0 0 var(--kpn-mc-btn) !important;
            width: var(--kpn-mc-btn) !important;
            height: var(--kpn-mc-btn) !important;
            margin: 0 !important;
            padding: 0 !important;
            visibility: hidden !important;
            pointer-events: none !important;
        }

        ${SAFE_SCOPE} .shakaplayer--center-controls-element > button,
        ${SAFE_SCOPE} .shakaplayer--center-controls-element > button:hover,
        ${SAFE_SCOPE} .shakaplayer--center-controls-element > button:focus,
        ${SAFE_SCOPE} .shakaplayer--center-controls-element > button:active,
        ${SAFE_SCOPE} .shakaplayer--center-controls-element > button[disabled] {
            flex: 0 0 var(--kpn-mc-btn) !important;
            width: var(--kpn-mc-btn) !important;
            height: var(--kpn-mc-btn) !important;
            min-width: var(--kpn-mc-btn) !important;
            min-height: var(--kpn-mc-btn) !important;
            margin: 0 !important;
            padding: 0 !important;
            display: inline-flex !important;
            align-items: center !important;
            justify-content: center !important;
            border-radius: 50% !important;
            background: transparent !important;
            background-image: none !important;
            border: none !important;
            outline: none !important;
            box-shadow: none !important;
            backdrop-filter: none !important;
            -webkit-backdrop-filter: none !important;
            pointer-events: auto !important;
            box-sizing: border-box !important;
        }

        ${SAFE_SCOPE} .shakaplayer--center-controls-element > button::before,
        ${SAFE_SCOPE} .shakaplayer--center-controls-element > button::after {
            background: transparent !important;
            border: none !important;
            box-shadow: none !important;
        }

        ${SAFE_SCOPE} .shakaplayer--center-controls-element button[disabled] {
            opacity: 0.35 !important;
            cursor: default !important;
        }

        /* Play/Pause valt exact over #play-button-placeholder (ook bij 5 knoppen op terugkijken/opnames) */
        ${SAFE_SCOPE} .shaka-play-button-container {
            position: absolute !important;
            inset: auto var(--kpn-mc-play-right) var(--kpn-mc-row-bottom) auto !important;
            width: var(--kpn-mc-btn) !important;
            height: var(--kpn-mc-row-h) !important;
            margin: 0 !important;
            padding: 0 !important;
            display: flex !important;
            align-items: center !important;
            justify-content: center !important;
            transform: none !important;
            background: transparent !important;
            border: none !important;
            box-shadow: none !important;
            pointer-events: none !important;
            z-index: 25 !important;
        }

        /* Alleen background-color wissen (niet background shorthand of ::before) zodat het
           eigen play/pause-icoon intact blijft; translate/scale compenseren KPN's baseline-offset */
        ${SAFE_SCOPE} .shaka-play-button,
        ${SAFE_SCOPE} .shaka-play-button:hover,
        ${SAFE_SCOPE} .shaka-play-button:focus,
        ${SAFE_SCOPE} .shaka-play-button:active,
        ${SAFE_SCOPE} .shaka-play-button[disabled] {
            width: var(--kpn-mc-btn) !important;
            height: var(--kpn-mc-btn) !important;
            min-width: var(--kpn-mc-btn) !important;
            min-height: var(--kpn-mc-btn) !important;
            margin: 0 !important;
            padding: 0 !important;
            border-radius: 50% !important;
            background-color: transparent !important;
            border: none !important;
            outline: none !important;
            box-shadow: none !important;
            backdrop-filter: none !important;
            -webkit-backdrop-filter: none !important;
            background-origin: content-box !important;
            background-size: contain !important;
            background-position: center !important;
            background-repeat: no-repeat !important;
            font-size: var(--kpn-mc-icon) !important;
            translate: 0 calc(var(--kpn-mc-icon) * -0.127) !important;
            scale: 1.22 !important;
            pointer-events: auto !important;
            box-sizing: border-box !important;
        }

        /* --- Modus B: 'hover' — in het midden zonder waas, verborgen tot hover/pauze --- */
        html.${ROOT_CLASS}.kpn-mc-center-hover .shaka-controls-container .shaka-play-button-container {
            pointer-events: none !important;
        }

        html.${ROOT_CLASS}.kpn-mc-center-hover .shaka-controls-container .shakaplayer--center-controls-element > button,
        html.${ROOT_CLASS}.kpn-mc-center-hover .shaka-controls-container .shaka-play-button {
            pointer-events: auto !important;
        }

        html.${ROOT_CLASS}.kpn-mc-center-hover .shaka-controls-container .shakaplayer--center-controls-element,
        html.${ROOT_CLASS}.kpn-mc-center-hover .shaka-controls-container .shaka-play-button {
            opacity: 0 !important;
            transition: opacity 0.16s ease !important;
        }

        html.${ROOT_CLASS}.kpn-mc-center-hover .shaka-controls-container .shakaplayer--center-controls-element:hover,
        html.${ROOT_CLASS}.kpn-mc-center-hover .shaka-controls-container .shaka-play-button:hover,
        html.${ROOT_CLASS}.kpn-mc-center-hover .shaka-controls-container:has(.shakaplayer--center-controls-element:hover) .shaka-play-button,
        html.${ROOT_CLASS}.kpn-mc-center-hover .shaka-controls-container:has(.shaka-play-button:hover) .shakaplayer--center-controls-element,
        html.${ROOT_CLASS}.kpn-mc-center-hover .shaka-controls-container:has(.shaka-play-button[icon="play"]) .shakaplayer--center-controls-element,
        html.${ROOT_CLASS}.kpn-mc-center-hover .shaka-controls-container:has(.shaka-play-button[icon="play"]) .shaka-play-button {
            opacity: 1 !important;
        }

        /* --- Modus C: 'hidden' — volledig verborgen --- */
        html.${ROOT_CLASS}.kpn-mc-center-hidden .shaka-controls-container .shakaplayer--center-controls-element,
        html.${ROOT_CLASS}.kpn-mc-center-hidden .shaka-controls-container .shaka-play-button-container {
            display: none !important;
            opacity: 0 !important;
            pointer-events: none !important;
        }

        /* =========================================================================
         * 10. Optionele debug-hulplijnen voor beide safe areas (CONFIG.debugSafeAreas)
         * ========================================================================= */
        html.${ROOT_CLASS}.kpn-mc-debug .shaka-controls-container::before,
        html.${ROOT_CLASS}.kpn-mc-debug .shaka-controls-container::after {
            content: "" !important;
            position: absolute !important;
            bottom: 0 !important;
            box-sizing: border-box !important;
            pointer-events: none !important;
            z-index: 9999 !important;
        }

        html.${ROOT_CLASS}.kpn-mc-debug .shaka-controls-container::before {
            left: 0 !important;
            width: var(--kpn-mc-left-max-w) !important;
            height: var(--kpn-mc-left-safe-h) !important;
            border: 1px dashed rgba(80, 220, 120, 0.85) !important;
            background: rgba(80, 220, 120, 0.08) !important;
        }

        html.${ROOT_CLASS}.kpn-mc-debug .shaka-controls-container::after {
            right: 0 !important;
            width: var(--kpn-mc-right-max-w) !important;
            height: var(--kpn-mc-right-safe-h) !important;
            border: 1px dashed rgba(80, 190, 255, 0.85) !important;
            background: rgba(80, 190, 255, 0.08) !important;
        }
    `;

    // =========================================================================
    // Stijl-injectie en root-klassen
    // =========================================================================
    function applyConfigClasses() {
        const root = document.documentElement;
        if (!root) return;

        const cl = root.classList;
        cl.add(ROOT_CLASS);
        cl.remove('kpn-mc-center-safe-area', 'kpn-mc-center-hover', 'kpn-mc-center-hidden');
        cl.add(`kpn-mc-center-${CENTER_MODE}`);
        cl.toggle('kpn-mc-always-show', Boolean(CONFIG.alwaysShowControls));
        cl.toggle('kpn-mc-hide-subtitle', !CONFIG.showSubtitle);
        cl.toggle('kpn-mc-debug', Boolean(CONFIG.debugSafeAreas));
    }

    function ensureStyles() {
        applyConfigClasses();

        let style = document.getElementById(STYLE_ID);
        if (!style) {
            style = document.createElement('style');
            style.id = STYLE_ID;
            style.textContent = CSS;
            (document.head || document.documentElement).appendChild(style);
        } else if (document.head && style.parentNode !== document.head) {
            // Verplaats van <html> naar einde van <head> zodra <head> klaar is
            document.head.appendChild(style);
        }
    }

    // =========================================================================
    // Layout-metingen en observer-lifecycle (zonder DOM-verplaatsing)
    // =========================================================================
    const INTERACTIVE_SELECTOR = [
        'button',
        'input',
        'a',
        'select',
        'textarea',
        'label',
        '[role="button"]',
        '[role="menu"]',
        '[role="menuitem"]',
        '[role="dialog"]',
        '[role="slider"]',
        '.shaka-controls-button-panel',
        '.shaka-seek-bar-container',
        '.shaka-current-time',
        '.player-back-button',
        '.shakaplayer--center-controls-element',
        '.shaka-play-button-container',
        '.settings-button',
        '.menu-popup',
        '[class*="popup"]',
        '[class*="modal"]',
        '[class*="dropdown"]',
    ].join(', ');

    const state = {
        container: null,
        dblClickTarget: null,
        panel: null,
        meta: null,
        timeBtn: null,
        tooltip: null,
        centerControls: null,
        resizeObserver: null,
        panelObserver: null,
        metaObserver: null,
        timeBtnObserver: null,
        tooltipObserver: null,
        centerObserver: null,
        rafId: 0,
        tooltipRafId: 0,
        domSyncRafId: 0,
        updatingTooltip: false,
    };

    function isPresentInLayout(el) {
        if (!el || !el.isConnected) return false;
        const rect = el.getBoundingClientRect();
        return rect.width > 0 && rect.height > 0 && window.getComputedStyle(el).display !== 'none';
    }

    function setCssVar(el, name, value) {
        if (el.style.getPropertyValue(name) !== value) {
            el.style.setProperty(name, value);
        }
    }

    function findActiveContainer() {
        const list = document.querySelectorAll('.shaka-controls-container');
        if (list.length === 0) return null;
        if (list.length === 1) return list[0];
        for (const candidate of list) {
            if (isPresentInLayout(candidate)) return candidate;
        }
        return list[list.length - 1];
    }

    function computePadX(container, containerRect, meta) {
        if (isPresentInLayout(meta)) {
            return Math.max(0, meta.getBoundingClientRect().left - containerRect.left);
        }
        const seekBar = container.querySelector('.shaka-seek-bar-container');
        if (isPresentInLayout(seekBar)) {
            return Math.max(0, seekBar.getBoundingClientRect().left - containerRect.left);
        }
        const base = Math.max(12, Math.min(containerRect.width * 0.009, 22));
        return base + SIDE_EXTRA;
    }

    function syncLiveIndicator(container) {
        const liveBtn = container.querySelector('.shaka-controls-button-panel .liveindicator-button button');
        if (!liveBtn) return;
        if (liveBtn.tabIndex !== -1) liveBtn.tabIndex = -1;
        if (liveBtn.getAttribute('aria-disabled') !== 'true') {
            liveBtn.setAttribute('aria-disabled', 'true');
        }
    }

    function updateLayout(container) {
        const containerRect = container.getBoundingClientRect();
        if (containerRect.width <= 0) return;

        syncLiveIndicator(container);

        const panel = container.querySelector('.shaka-controls-button-panel');
        const meta = container.querySelector('.shaka--metadata-element');
        const padX = computePadX(container, containerRect, meta);
        const panelStyle = panel ? window.getComputedStyle(panel) : null;
        const rawPadRight = panelStyle ? parseFloat(panelStyle.paddingRight) : NaN;
        const panelPadRight = Number.isFinite(rawPadRight) ? rawPadRight : padX;
        const rawGap = panelStyle ? parseFloat(panelStyle.columnGap || panelStyle.gap) : NaN;
        const panelGap = Number.isFinite(rawGap) ? rawGap : 4;

        // --- Voortgangsbalk: reserveer ruimte rechts voor Live/tijd-knop ---
        const timeBtn = container.querySelector('[data-t="player-current-time-button"], .shaka-current-time');
        if (isPresentInLayout(timeBtn)) {
            const reserve = Math.ceil(timeBtn.getBoundingClientRect().width + 12);
            setCssVar(container, VAR_SEEK_RESERVE, `${reserve}px`);
        } else {
            setCssVar(container, VAR_SEEK_RESERVE, '0px');
        }

        // --- Rechter controls eerst meten zodat lange titels links vrij kunnen meegroeien zonder overlap ---
        const rightItems = [
            container.querySelector('.shaka-controls-button-panel .liveindicator-button'),
            container.querySelector('.shaka-controls-button-panel .captions'),
            container.querySelector('.shaka-controls-button-panel .settings-button'),
            container.querySelector('.shaka-controls-button-panel .shaka-pip-button'),
            container.querySelector('.shaka-controls-button-panel .shaka-cast-button'),
            container.querySelector('.shaka-controls-button-panel .shaka-remote-button'),
            container.querySelector('.shaka-controls-button-panel .shaka-fullscreen-button'),
        ].filter(isPresentInLayout);

        let rightClusterW = 0;
        if (rightItems.length > 0) {
            let minL = Infinity;
            let maxR = -Infinity;
            for (const el of rightItems) {
                const r = el.getBoundingClientRect();
                if (r.left < minL) minL = r.left;
                if (r.right > maxR) maxR = r.right;
            }
            rightClusterW = Math.max(0, maxR - minL);
        }

        let totalRightW = rightItems.length > 0 ? panelPadRight + rightClusterW : padX;

        if (CENTER_MODE === 'safe-area') {
            const rightOffset = rightItems.length > 0
                ? Math.round(panelPadRight + rightClusterW + panelGap)
                : Math.round(padX);
            setCssVar(container, VAR_CENTER_RIGHT, `${rightOffset}px`);

            const centerControls = container.querySelector('.shakaplayer--center-controls-element');
            if (isPresentInLayout(centerControls)) {
                totalRightW = rightOffset + centerControls.getBoundingClientRect().width;
            } else {
                totalRightW = rightOffset;
            }

            // Lijn play/pause exact uit op #play-button-placeholder (3 knoppen live, 5 knoppen terugkijken/opname)
            const placeholder = container.querySelector('#play-button-placeholder');
            if (isPresentInLayout(placeholder)) {
                const playRight = Math.round((containerRect.right - placeholder.getBoundingClientRect().right) * 2) / 2;
                setCssVar(container, VAR_PLAY_RIGHT, `${playRight}px`);
            } else if (!placeholder) {
                container.style.removeProperty(VAR_PLAY_RIGHT);
            }
        }

        // --- Linker controls: schuiven mee met de volledige lengte van de programmatitel ---
        const leftItems = [
            container.querySelector('.shaka-controls-button-panel .startover'),
            container.querySelector('.shaka-controls-button-panel .shaka-mute-button'),
            container.querySelector('.shaka-controls-button-panel .shaka-volume-bar-container'),
        ].filter(isPresentInLayout);

        let leftClusterW = 0;
        if (leftItems.length > 0) {
            let minL = Infinity;
            let maxR = -Infinity;
            for (const el of leftItems) {
                const r = el.getBoundingClientRect();
                if (r.left < minL) minL = r.left;
                if (r.right > maxR) maxR = r.right;
            }
            leftClusterW = Math.max(0, maxR - minL);
        }

        if (isPresentInLayout(meta)) {
            const gapAfterMeta = leftClusterW > 0 ? 14 : 0;
            const minGapToRight = 24;
            const maxMetaW = Math.max(
                140,
                Math.floor(containerRect.width - totalRightW - padX - leftClusterW - gapAfterMeta - minGapToRight)
            );
            setCssVar(container, VAR_META_MAX_W, `${maxMetaW}px`);

            const metaRight = meta.getBoundingClientRect().right - containerRect.left;
            setCssVar(container, VAR_LEFT_OFFSET, `${Math.round(metaRight + 14)}px`);
        } else {
            setCssVar(container, VAR_LEFT_OFFSET, `${Math.round(padX)}px`);
        }
    }

    function clampSeekTooltip(container) {
        const tooltip = container.querySelector('.shaka-seek-bar--tooltip');
        if (!tooltip) return;

        if (tooltip.classList.contains('shaka-hidden')) {
            if (tooltip.dataset.kpnMcShift) {
                state.updatingTooltip = true;
                delete tooltip.dataset.kpnMcShift;
                tooltip.style.translate = '';
                state.updatingTooltip = false;
            }
            return;
        }

        const cRect = container.getBoundingClientRect();
        const tRect = tooltip.getBoundingClientRect();
        if (cRect.width <= 0 || tRect.width <= 0) return;

        const lastShift = Number(tooltip.dataset.kpnMcShift || '0');
        const rawLeft = tRect.left - cRect.left - lastShift;
        const rawRight = rawLeft + tRect.width;
        const margin = 8;

        let shift = 0;
        if (rawLeft < margin) {
            shift = Math.ceil(margin - rawLeft);
        } else if (rawRight > cRect.width - margin) {
            shift = Math.floor(cRect.width - margin - rawRight);
        }

        if (shift !== lastShift) {
            state.updatingTooltip = true;
            tooltip.dataset.kpnMcShift = String(shift);
            tooltip.style.translate = shift ? `${shift}px 0` : '';
            state.updatingTooltip = false;
        }
    }

    function scheduleMeasure() {
        if (state.rafId) return;
        state.rafId = window.requestAnimationFrame(() => {
            state.rafId = 0;
            const container = state.container && state.container.isConnected
                ? state.container
                : findActiveContainer();
            if (!container) return;
            updateLayout(container);
            clampSeekTooltip(container);
        });
    }

    function scheduleTooltipClamp() {
        if (state.updatingTooltip || state.tooltipRafId) return;
        state.tooltipRafId = window.requestAnimationFrame(() => {
            state.tooltipRafId = 0;
            const container = state.container && state.container.isConnected
                ? state.container
                : findActiveContainer();
            if (!container) return;
            clampSeekTooltip(container);
        });
    }

    function handleMetaLoad() {
        scheduleMeasure();
    }

    function findVideoContainer(container) {
        const shakaRoot = container.closest('.shaka-video-container');
        if (shakaRoot) return shakaRoot;
        let el = container.parentElement;
        while (el && el !== document.body && el !== document.documentElement) {
            if (el.querySelector('video')) return el;
            el = el.parentElement;
        }
        return container.parentElement || container;
    }

    function toggleFullscreen(container, videoContainer) {
        const fsBtn = container.querySelector(
            '.shaka-fullscreen-button, [data-t="player-enable-fullscreen-button"], [data-t="player-disable-fullscreen-button"]'
        );
        if (fsBtn && !fsBtn.disabled) {
            fsBtn.click();
            return;
        }

        const fsEl = document.fullscreenElement || document.webkitFullscreenElement;
        if (fsEl) {
            if (document.exitFullscreen) {
                document.exitFullscreen().catch(() => {});
            } else if (document.webkitExitFullscreen) {
                document.webkitExitFullscreen();
            }
        } else if (videoContainer.requestFullscreen) {
            videoContainer.requestFullscreen().catch(() => {});
        } else if (videoContainer.webkitRequestFullscreen) {
            videoContainer.webkitRequestFullscreen();
        }
    }

    function handleVideoDblClick(event) {
        if (!CONFIG.doubleClickFullscreen) return;
        if (event.button !== 0 || event.defaultPrevented) return;
        if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;

        const targetEl = event.target instanceof Element
            ? event.target
            : (event.target && event.target.parentElement);
        if (targetEl && targetEl.closest(INTERACTIVE_SELECTOR)) return;

        const container = state.container && state.container.isConnected
            ? state.container
            : findActiveContainer();
        if (!container) return;

        const videoContainer = state.dblClickTarget || findVideoContainer(container);
        event.preventDefault();
        toggleFullscreen(container, videoContainer);
    }

    function disconnectObservers() {
        if (state.rafId) {
            window.cancelAnimationFrame(state.rafId);
            state.rafId = 0;
        }
        if (state.tooltipRafId) {
            window.cancelAnimationFrame(state.tooltipRafId);
            state.tooltipRafId = 0;
        }
        if (state.domSyncRafId) {
            window.cancelAnimationFrame(state.domSyncRafId);
            state.domSyncRafId = 0;
        }
        if (state.dblClickTarget) {
            state.dblClickTarget.removeEventListener('dblclick', handleVideoDblClick);
            state.dblClickTarget = null;
        }
        if (state.resizeObserver) {
            state.resizeObserver.disconnect();
            state.resizeObserver = null;
        }
        if (state.panelObserver) {
            state.panelObserver.disconnect();
            state.panelObserver = null;
        }
        if (state.metaObserver) {
            state.metaObserver.disconnect();
            state.metaObserver = null;
        }
        if (state.meta) {
            state.meta.removeEventListener('load', handleMetaLoad, true);
        }
        if (state.timeBtnObserver) {
            state.timeBtnObserver.disconnect();
            state.timeBtnObserver = null;
        }
        if (state.tooltipObserver) {
            state.tooltipObserver.disconnect();
            state.tooltipObserver = null;
        }
        if (state.centerObserver) {
            state.centerObserver.disconnect();
            state.centerObserver = null;
        }
        state.container = null;
        state.panel = null;
        state.meta = null;
        state.timeBtn = null;
        state.tooltip = null;
        state.centerControls = null;
    }

    function syncObservers(container) {
        if (!container) {
            if (state.container) disconnectObservers();
            return;
        }

        let changed = false;

        if (container !== state.container) {
            disconnectObservers();
            state.container = container;
            if (typeof ResizeObserver === 'function') {
                state.resizeObserver = new ResizeObserver(scheduleMeasure);
                state.resizeObserver.observe(container);
            }
            changed = true;
        }

        const dblClickTarget = CONFIG.doubleClickFullscreen
            ? findVideoContainer(container)
            : null;
        if (dblClickTarget !== state.dblClickTarget) {
            if (state.dblClickTarget) {
                state.dblClickTarget.removeEventListener('dblclick', handleVideoDblClick);
            }
            state.dblClickTarget = dblClickTarget;
            if (dblClickTarget) {
                dblClickTarget.addEventListener('dblclick', handleVideoDblClick);
            }
        }

        const panel = container.querySelector('.shaka-controls-button-panel');
        if (panel !== state.panel) {
            if (state.panel && state.resizeObserver) state.resizeObserver.unobserve(state.panel);
            if (state.panelObserver) {
                state.panelObserver.disconnect();
                state.panelObserver = null;
            }
            state.panel = panel;
            if (panel) {
                if (state.resizeObserver) state.resizeObserver.observe(panel);
                state.panelObserver = new MutationObserver((mutations) => {
                    for (const m of mutations) {
                        if (
                            m.type === 'attributes' &&
                            m.attributeName === 'style' &&
                            m.target instanceof Element &&
                            m.target.closest('.shaka-volume-bar-container')
                        ) {
                            continue;
                        }
                        scheduleMeasure();
                        return;
                    }
                });
                state.panelObserver.observe(panel, {
                    childList: true,
                    subtree: true,
                    attributes: true,
                    attributeFilter: ['class', 'hidden', 'style'],
                });
            }
            changed = true;
        }

        const meta = container.querySelector('.shaka--metadata-element');
        if (meta !== state.meta) {
            if (state.meta) {
                state.meta.removeEventListener('load', handleMetaLoad, true);
                if (state.resizeObserver) state.resizeObserver.unobserve(state.meta);
            }
            if (state.metaObserver) {
                state.metaObserver.disconnect();
                state.metaObserver = null;
            }
            state.meta = meta;
            if (meta) {
                meta.addEventListener('load', handleMetaLoad, true);
                state.metaObserver = new MutationObserver(scheduleMeasure);
                state.metaObserver.observe(meta, {
                    childList: true,
                    subtree: true,
                    characterData: true,
                    attributes: true,
                    attributeFilter: ['src'],
                });
                if (state.resizeObserver) state.resizeObserver.observe(meta);
            }
            changed = true;
        }

        const timeBtn = container.querySelector('[data-t="player-current-time-button"], .shaka-current-time');
        if (timeBtn !== state.timeBtn) {
            if (state.timeBtn && state.resizeObserver) state.resizeObserver.unobserve(state.timeBtn);
            if (state.timeBtnObserver) {
                state.timeBtnObserver.disconnect();
                state.timeBtnObserver = null;
            }
            state.timeBtn = timeBtn;
            if (timeBtn) {
                state.timeBtnObserver = new MutationObserver(scheduleMeasure);
                state.timeBtnObserver.observe(timeBtn, {
                    childList: true,
                    subtree: true,
                    characterData: true,
                });
                if (state.resizeObserver) state.resizeObserver.observe(timeBtn);
            }
            changed = true;
        }

        const tooltip = container.querySelector('.shaka-seek-bar--tooltip');
        if (tooltip !== state.tooltip) {
            if (state.tooltipObserver) {
                state.tooltipObserver.disconnect();
                state.tooltipObserver = null;
            }
            state.tooltip = tooltip;
            if (tooltip) {
                state.tooltipObserver = new MutationObserver(scheduleTooltipClamp);
                state.tooltipObserver.observe(tooltip, {
                    attributes: true,
                    attributeFilter: ['class', 'style'],
                    childList: true,
                    subtree: true,
                    characterData: true,
                });
            }
            changed = true;
        }

        const centerControls = container.querySelector('.shakaplayer--center-controls-element');
        if (centerControls !== state.centerControls) {
            if (state.centerControls && state.resizeObserver) {
                state.resizeObserver.unobserve(state.centerControls);
            }
            if (state.centerObserver) {
                state.centerObserver.disconnect();
                state.centerObserver = null;
            }
            state.centerControls = centerControls;
            if (centerControls) {
                if (state.resizeObserver) state.resizeObserver.observe(centerControls);
                state.centerObserver = new MutationObserver(scheduleMeasure);
                state.centerObserver.observe(centerControls, {
                    childList: true,
                    subtree: true,
                    attributes: true,
                    attributeFilter: ['class', 'hidden', 'style'],
                });
            }
            changed = true;
        }

        if (changed) {
            // Direct eerste meting (geen 1-frame sprong bij mount) + rAF-pass zodra layout/fonts stabiel zijn
            updateLayout(container);
            clampSeekTooltip(container);
            scheduleMeasure();
        }
    }

    function init() {
        ensureStyles();

        const domObserver = new MutationObserver(() => {
            const style = document.getElementById(STYLE_ID);
            if (
                !style ||
                (document.head && style.parentNode !== document.head) ||
                !document.documentElement.classList.contains(ROOT_CLASS)
            ) {
                ensureStyles();
            }

            // Reageer direct bij mount/unmount van de speler; coalesce overige DOM-wijzigingen (bv. ondertiteling)
            if (!state.container || !state.container.isConnected) {
                syncObservers(findActiveContainer());
                return;
            }

            if (!state.domSyncRafId) {
                state.domSyncRafId = window.requestAnimationFrame(() => {
                    state.domSyncRafId = 0;
                    syncObservers(findActiveContainer());
                });
            }
        });

        domObserver.observe(document.documentElement, {
            childList: true,
            subtree: true,
        });

        window.addEventListener('resize', scheduleMeasure, { passive: true });
        window.addEventListener('load', scheduleMeasure, { passive: true });
        document.addEventListener('fullscreenchange', scheduleMeasure, { passive: true });
        document.addEventListener('webkitfullscreenchange', scheduleMeasure, { passive: true });
        if (document.fonts && document.fonts.ready) {
            document.fonts.ready.then(scheduleMeasure);
        }

        syncObservers(findActiveContainer());
    }

    // CSS direct injecteren bij document-start (voorkomt korte flash van oude overlay)
    ensureStyles();

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init, { once: true });
    } else {
        init();
    }
})();
