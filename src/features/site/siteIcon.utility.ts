export const ICON_SVG = [
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128" aria-hidden="true">',
    '<defs>',
    '<linearGradient id="cs-sea" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#14608c"/><stop offset="1" stop-color="#04121f"/></linearGradient>',
    '<linearGradient id="cs-fin" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#e4f1f9"/><stop offset="1" stop-color="#7f98ad"/></linearGradient>',
    '<linearGradient id="cs-water" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2b9bcc"/><stop offset="1" stop-color="#0b3c5c"/></linearGradient>',
    '<clipPath id="cs-tile"><rect width="128" height="128" rx="28"/></clipPath>',
    '</defs>',
    '<g clip-path="url(#cs-tile)">',
    '<rect width="128" height="128" fill="url(#cs-sea)"/>',
    '<path d="M30 0 L48 0 L30 128 L12 128 Z" fill="#ffffff" opacity="0.05"/>',
    '<path d="M78 0 L90 0 L70 128 L58 128 Z" fill="#ffffff" opacity="0.04"/>',
    '<path d="M118 100 C100 70 80 38 46 22 Q36.5 18.5 40 27.5 C47 52 38 80 12 100 Z" fill="url(#cs-fin)"/>',
    '<path d="M0 88 Q16 80 32 88 T64 88 T96 88 T128 88 V128 H0 Z" fill="url(#cs-water)"/>',
    '<path d="M0 88 Q16 80 32 88 T64 88 T96 88 T128 88" fill="none" stroke="#bfe9ff" stroke-opacity="0.7" stroke-width="2.5"/>',
    '<path d="M8 104 Q20 100 32 104 M54 110 Q68 105 82 110 M96 102 Q108 98 120 102" fill="none" stroke="#bfe9ff" stroke-opacity="0.25" stroke-width="2" stroke-linecap="round"/>',
    '</g>',
    '</svg>',
].join('')

export const FAVICON = `data:image/svg+xml,${encodeURIComponent(ICON_SVG)}`
