/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Early-2000s glossy crystal/aqua vector icons encoded as crisp SVG data URIs.
 * Scales cleanly at desktop (48px), start menu (22px), and taskbar/titlebar (16px).
 */

function toDataUri(svg: string): string {
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg.replace(/\s+/g, ' ').trim())}`;
}

const RAW_ICONS: Record<string, string> = {
  myComputer: `
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">
      <defs>
        <linearGradient id="mcBezel" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#f4f8fc"/>
          <stop offset="50%" stop-color="#c9d7e8"/>
          <stop offset="100%" stop-color="#8ea6c4"/>
        </linearGradient>
        <linearGradient id="mcScreen" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="#76dcff"/>
          <stop offset="48%" stop-color="#1982e8"/>
          <stop offset="100%" stop-color="#073b8f"/>
        </linearGradient>
        <linearGradient id="mcGloss" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#ffffff" stop-opacity="0.8"/>
          <stop offset="100%" stop-color="#ffffff" stop-opacity="0"/>
        </linearGradient>
        <linearGradient id="mcStand" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#e3ecf6"/>
          <stop offset="100%" stop-color="#7a93b0"/>
        </linearGradient>
      </defs>
      <ellipse cx="32" cy="57" rx="20" ry="4" fill="#041c40" fill-opacity="0.35"/>
      <path d="M25 47h14l3 7H22l3-7z" fill="url(#mcStand)" stroke="#4c6482" stroke-width="1.5"/>
      <rect x="16" y="53" width="32" height="4.5" rx="2.2" fill="url(#mcBezel)" stroke="#48617f" stroke-width="1.5"/>
      <rect x="6" y="8" width="52" height="40" rx="7" fill="url(#mcBezel)" stroke="#425e80" stroke-width="2"/>
      <rect x="11" y="13" width="42" height="28" rx="3.5" fill="url(#mcScreen)" stroke="#093678" stroke-width="1.5"/>
      <path d="M12.5 14.5h39v12c-12 3-26 3-39 0v-12z" fill="url(#mcGloss)"/>
      <path d="M14 35c8-9 18-3 24-9 5-5 10-4 13-1v14H14v-4z" fill="#5fe8ff" fill-opacity="0.32"/>
      <circle cx="51" cy="44" r="2" fill="#32ef8a" stroke="#0c5e34" stroke-width="0.8"/>
    </svg>
  `,

  chrome: `
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">
      <defs>
        <radialGradient id="glOrb" cx="35%" cy="28%" r="70%">
          <stop offset="0%" stop-color="#b4f5ff"/>
          <stop offset="35%" stop-color="#2ea3ff"/>
          <stop offset="78%" stop-color="#0a54be"/>
          <stop offset="100%" stop-color="#052b73"/>
        </radialGradient>
        <linearGradient id="glShine" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#ffffff" stop-opacity="0.9"/>
          <stop offset="100%" stop-color="#ffffff" stop-opacity="0"/>
        </linearGradient>
        <linearGradient id="glRing" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="#fff4a8"/>
          <stop offset="50%" stop-color="#43f0ff"/>
          <stop offset="100%" stop-color="#80d4ff"/>
        </linearGradient>
      </defs>
      <ellipse cx="32" cy="58" rx="18" ry="3.8" fill="#041c40" fill-opacity="0.35"/>
      <circle cx="32" cy="31" r="24" fill="url(#glOrb)" stroke="#07357d" stroke-width="2"/>
      <ellipse cx="32" cy="31" rx="11" ry="23" fill="none" stroke="#9beaff" stroke-opacity="0.6" stroke-width="1.6"/>
      <ellipse cx="32" cy="31" rx="23" ry="9" fill="none" stroke="#9beaff" stroke-opacity="0.6" stroke-width="1.6"/>
      <line x1="9" y1="31" x2="55" y2="31" stroke="#b8f2ff" stroke-opacity="0.55" stroke-width="1.4"/>
      <path d="M10 38c9 8 33 4 45-12" fill="none" stroke="url(#glRing)" stroke-width="3.6" stroke-linecap="round"/>
      <ellipse cx="32" cy="18" rx="16" ry="9" fill="url(#glShine)"/>
    </svg>
  `,

  notepad: `
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">
      <defs>
        <linearGradient id="npPage" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#ffffff"/>
          <stop offset="100%" stop-color="#dce9f8"/>
        </linearGradient>
        <linearGradient id="npTop" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#76cfff"/>
          <stop offset="50%" stop-color="#1d7be3"/>
          <stop offset="100%" stop-color="#0d4fa6"/>
        </linearGradient>
        <linearGradient id="npPen" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="#ffdc7a"/>
          <stop offset="55%" stop-color="#f39c12"/>
          <stop offset="100%" stop-color="#b85b00"/>
        </linearGradient>
      </defs>
      <ellipse cx="30" cy="58" rx="18" ry="3.5" fill="#041c40" fill-opacity="0.32"/>
      <rect x="11" y="9" width="38" height="47" rx="5" fill="url(#npPage)" stroke="#3d6191" stroke-width="2"/>
      <rect x="11" y="9" width="38" height="11" rx="4.5" fill="url(#npTop)" stroke="#164684" stroke-width="1.5"/>
      <circle cx="19" cy="14" r="2.2" fill="#e6f7ff"/>
      <circle cx="30" cy="14" r="2.2" fill="#e6f7ff"/>
      <circle cx="41" cy="14" r="2.2" fill="#e6f7ff"/>
      <line x1="17" y1="28" x2="42" y2="28" stroke="#85aad4" stroke-width="2" stroke-linecap="round"/>
      <line x1="17" y1="35" x2="42" y2="35" stroke="#85aad4" stroke-width="2" stroke-linecap="round"/>
      <line x1="17" y1="42" x2="36" y2="42" stroke="#85aad4" stroke-width="2" stroke-linecap="round"/>
      <line x1="17" y1="49" x2="31" y2="49" stroke="#85aad4" stroke-width="2" stroke-linecap="round"/>
      <g transform="rotate(34 45 34)">
        <rect x="43" y="16" width="7" height="31" rx="2" fill="url(#npPen)" stroke="#7c3e00" stroke-width="1.5"/>
        <polygon points="43,47 50,47 46.5,55" fill="#f7e2b8" stroke="#7c3e00" stroke-width="1.2"/>
        <polygon points="45.3,52 47.7,52 46.5,55" fill="#23364d"/>
        <rect x="43" y="15" width="7" height="5" rx="1.5" fill="#ff84a1" stroke="#8f2943" stroke-width="1.2"/>
      </g>
    </svg>
  `,

  paint: `
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">
      <defs>
        <radialGradient id="ptBase" cx="35%" cy="28%" r="70%">
          <stop offset="0%" stop-color="#ffffff"/>
          <stop offset="55%" stop-color="#ddeaf8"/>
          <stop offset="100%" stop-color="#9db8d8"/>
        </radialGradient>
        <linearGradient id="ptBrush" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="#7cd6ff"/>
          <stop offset="50%" stop-color="#1978df"/>
          <stop offset="100%" stop-color="#0b4694"/>
        </linearGradient>
      </defs>
      <ellipse cx="31" cy="57" rx="20" ry="3.6" fill="#041c40" fill-opacity="0.33"/>
      <path d="M32 10C17 10 8 20 8 33c0 12 9 20 22 20 5 0 9-2.5 9-6.5 0-2.5-1.5-4.3-1.5-6.2 0-2.6 2.1-4.3 5-4.3h5.5c5.5 0 9-4 9-9.5C57 17 46 10 32 10z" fill="url(#ptBase)" stroke="#3e5f87" stroke-width="2"/>
      <circle cx="21" cy="24" r="4.5" fill="#ff4757" stroke="#991a26" stroke-width="1.2"/>
      <circle cx="33" cy="19" r="4.5" fill="#ffd32a" stroke="#a67c00" stroke-width="1.2"/>
      <circle cx="44" cy="24" r="4.5" fill="#2ed573" stroke="#12753a" stroke-width="1.2"/>
      <circle cx="19" cy="36" r="4.5" fill="#1e90ff" stroke="#0c4a91" stroke-width="1.2"/>
      <circle cx="30" cy="43" r="4" fill="#9b59b6" stroke="#532369" stroke-width="1.2"/>
      <ellipse cx="21" cy="22.5" rx="2" ry="1.1" fill="#ffffff" fill-opacity="0.7"/>
      <ellipse cx="33" cy="17.5" rx="2" ry="1.1" fill="#ffffff" fill-opacity="0.7"/>
      <ellipse cx="44" cy="22.5" rx="2" ry="1.1" fill="#ffffff" fill-opacity="0.7"/>
      <path d="M40 37l16-20 4 3-16 20z" fill="url(#ptBrush)" stroke="#08326b" stroke-width="1.4"/>
      <path d="M35 45c2-4 5-6 8-4 2 2 1 6-3 8-3 1.4-6 0.4-5-4z" fill="#ff6b81" stroke="#8a1d32" stroke-width="1.3"/>
    </svg>
  `,

  doom: `
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">
      <defs>
        <radialGradient id="dmDisc" cx="35%" cy="28%" r="72%">
          <stop offset="0%" stop-color="#ffb199"/>
          <stop offset="35%" stop-color="#e53924"/>
          <stop offset="80%" stop-color="#7c0e0e"/>
          <stop offset="100%" stop-color="#3c0606"/>
        </radialGradient>
        <linearGradient id="dmShine" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#ffffff" stop-opacity="0.82"/>
          <stop offset="100%" stop-color="#ffffff" stop-opacity="0"/>
        </linearGradient>
        <linearGradient id="dmMetal" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="#ffffff"/>
          <stop offset="50%" stop-color="#bcc8d6"/>
          <stop offset="100%" stop-color="#5d6e82"/>
        </linearGradient>
      </defs>
      <ellipse cx="32" cy="58" rx="19" ry="3.6" fill="#041c40" fill-opacity="0.38"/>
      <rect x="8" y="8" width="48" height="48" rx="12" fill="url(#dmDisc)" stroke="#4a0909" stroke-width="2.2"/>
      <rect x="11" y="10.5" width="42" height="19" rx="9" fill="url(#dmShine)"/>
      <path d="M18 44V20h10c7 0 11 4.5 11 12s-4 12-11 12H18zm6-5.5h3.8c3.6 0 5.4-2.4 5.4-6.5s-1.8-6.5-5.4-6.5H24v13z" fill="url(#dmMetal)" stroke="#2b0606" stroke-width="1.3"/>
      <path d="M43 20h5v24h-5z" fill="#ffd166" stroke="#4a1606" stroke-width="1.2"/>
    </svg>
  `,

  gemini: `
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">
      <defs>
        <linearGradient id="gmBubble" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#8be4ff"/>
          <stop offset="46%" stop-color="#2286f2"/>
          <stop offset="52%" stop-color="#0d5ac7"/>
          <stop offset="100%" stop-color="#2a94f7"/>
        </linearGradient>
        <linearGradient id="gmGloss" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#ffffff" stop-opacity="0.88"/>
          <stop offset="100%" stop-color="#ffffff" stop-opacity="0.05"/>
        </linearGradient>
      </defs>
      <ellipse cx="32" cy="58" rx="18" ry="3.5" fill="#041c40" fill-opacity="0.33"/>
      <path d="M12 12h40c4.4 0 8 3.6 8 8v21c0 4.4-3.6 8-8 8H28l-11 8v-8h-5c-4.4 0-8-3.6-8-8V20c0-4.4 3.6-8 8-8z" fill="url(#gmBubble)" stroke="#083882" stroke-width="2"/>
      <rect x="8" y="14.5" width="48" height="14" rx="7" fill="url(#gmGloss)"/>
      <path d="M32 18c1.5 7 5.5 11 12.5 12.5C37.5 32 33.5 36 32 43c-1.5-7-5.5-11-12.5-12.5C26.5 29 30.5 25 32 18z" fill="#ffffff" stroke="#85d7ff" stroke-width="1"/>
    </svg>
  `,

  minesweeper: `
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">
      <defs>
        <radialGradient id="msSphere" cx="35%" cy="30%" r="65%">
          <stop offset="0%" stop-color="#a2b4c8"/>
          <stop offset="35%" stop-color="#3e5166"/>
          <stop offset="80%" stop-color="#14202e"/>
          <stop offset="100%" stop-color="#070d14"/>
        </radialGradient>
        <radialGradient id="msLed" cx="35%" cy="35%" r="65%">
          <stop offset="0%" stop-color="#ffcabd"/>
          <stop offset="50%" stop-color="#ff3838"/>
          <stop offset="100%" stop-color="#8c0d0d"/>
        </radialGradient>
      </defs>
      <ellipse cx="32" cy="58" rx="18" ry="3.5" fill="#041c40" fill-opacity="0.36"/>
      <g stroke="#293b4f" stroke-width="4.5" stroke-linecap="round">
        <line x1="32" y1="8" x2="32" y2="56"/>
        <line x1="8" y1="32" x2="56" y2="32"/>
        <line x1="15" y1="15" x2="49" y2="49"/>
        <line x1="49" y1="15" x2="15" y2="49"/>
      </g>
      <circle cx="32" cy="32" r="18" fill="url(#msSphere)" stroke="#08121f" stroke-width="2"/>
      <ellipse cx="26" cy="24" rx="7" ry="4" transform="rotate(-25 26 24)" fill="#ffffff" fill-opacity="0.58"/>
      <circle cx="36" cy="35" r="5" fill="url(#msLed)" stroke="#4f0707" stroke-width="1"/>
    </svg>
  `,

  mediaPlayer: `
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">
      <defs>
        <radialGradient id="mpOuter" cx="35%" cy="24%" r="72%">
          <stop offset="0%" stop-color="#b8f4ff"/>
          <stop offset="32%" stop-color="#2ca4ff"/>
          <stop offset="72%" stop-color="#0b55c7"/>
          <stop offset="100%" stop-color="#052461"/>
        </radialGradient>
        <linearGradient id="mpGloss" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#ffffff" stop-opacity="0.92"/>
          <stop offset="100%" stop-color="#ffffff" stop-opacity="0"/>
        </linearGradient>
        <linearGradient id="mpEq" x1="0" y1="1" x2="0" y2="0">
          <stop offset="0%" stop-color="#00ff9d"/>
          <stop offset="100%" stop-color="#7ef9ff"/>
        </linearGradient>
      </defs>
      <ellipse cx="32" cy="58" rx="19" ry="3.8" fill="#041c40" fill-opacity="0.38"/>
      <circle cx="32" cy="31" r="24" fill="url(#mpOuter)" stroke="#062c6e" stroke-width="2.2"/>
      <circle cx="32" cy="31" r="19" fill="none" stroke="#8de8ff" stroke-opacity="0.55" stroke-width="1.5"/>
      <ellipse cx="32" cy="18" rx="16.5" ry="9" fill="url(#mpGloss)"/>
      <polygon points="26,20 45,31 26,42" fill="#ffffff" stroke="#083d8f" stroke-width="1.6" stroke-linejoin="round"/>
      <rect x="17" y="34" width="3.5" height="9" rx="1.2" fill="url(#mpEq)"/>
      <rect x="44" y="36" width="3.5" height="7" rx="1.2" fill="url(#mpEq)"/>
    </svg>
  `,

  imageViewer: `
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">
      <defs>
        <linearGradient id="ivSky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#69d2ff"/>
          <stop offset="100%" stop-color="#1978e2"/>
        </linearGradient>
        <linearGradient id="ivFrame" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#ffffff"/>
          <stop offset="100%" stop-color="#bfd4ec"/>
        </linearGradient>
      </defs>
      <rect x="6" y="10" width="52" height="44" rx="6" fill="url(#ivFrame)" stroke="#395c85" stroke-width="2"/>
      <rect x="11" y="15" width="42" height="34" rx="3" fill="url(#ivSky)" stroke="#154787" stroke-width="1.4"/>
      <circle cx="22" cy="24" r="4.5" fill="#fff294"/>
      <path d="M12 48l12-15 10 10 8-11 10 16H12z" fill="#1aa36f"/>
      <path d="M12 16h40v10c-14 3-26 3-40 0V16z" fill="#ffffff" fill-opacity="0.35"/>
    </svg>
  `,

  cDrive: `
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">
      <defs>
        <linearGradient id="cdTop" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#f7fbff"/>
          <stop offset="50%" stop-color="#c6d7ea"/>
          <stop offset="100%" stop-color="#87a1bf"/>
        </linearGradient>
        <linearGradient id="cdFront" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#76c5ff"/>
          <stop offset="50%" stop-color="#1b74db"/>
          <stop offset="100%" stop-color="#0b4696"/>
        </linearGradient>
      </defs>
      <path d="M13 18h38l7 20H6l7-20z" fill="url(#cdTop)" stroke="#446080" stroke-width="2" stroke-linejoin="round"/>
      <rect x="6" y="37" width="52" height="15" rx="4" fill="url(#cdFront)" stroke="#093373" stroke-width="2"/>
      <rect x="13" y="42.5" width="24" height="4" rx="2" fill="#07285c" fill-opacity="0.65"/>
      <circle cx="48" cy="44.5" r="3" fill="#42ff9e" stroke="#0b5932" stroke-width="1"/>
    </svg>
  `,

  imageFile: `
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">
      <defs>
        <linearGradient id="ifPaper" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#ffffff"/>
          <stop offset="100%" stop-color="#d5e5f7"/>
        </linearGradient>
      </defs>
      <path d="M13 7h26l12 12v38H13V7z" fill="url(#ifPaper)" stroke="#43658f" stroke-width="2" stroke-linejoin="round"/>
      <path d="M39 7v12h12" fill="#a8c7e8" stroke="#43658f" stroke-width="2" stroke-linejoin="round"/>
      <rect x="19" y="24" width="26" height="24" rx="2.5" fill="#2b95f5" stroke="#134b8e" stroke-width="1.4"/>
      <circle cx="26" cy="31" r="3" fill="#ffef82"/>
      <path d="M20 47l7-9 6 6 5-7 6 10H20z" fill="#21b87d"/>
    </svg>
  `,

  startOrb: `
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32">
      <defs>
        <linearGradient id="so1" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="#ff9975"/>
          <stop offset="100%" stop-color="#e53924"/>
        </linearGradient>
        <linearGradient id="so2" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="#9bf76b"/>
          <stop offset="100%" stop-color="#28a745"/>
        </linearGradient>
        <linearGradient id="so3" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="#7ce4ff"/>
          <stop offset="100%" stop-color="#1479eb"/>
        </linearGradient>
        <linearGradient id="so4" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="#fff07a"/>
          <stop offset="100%" stop-color="#f2a20c"/>
        </linearGradient>
      </defs>
      <path d="M4 7c3.5-1.6 7-1.6 10.5 0v8.2c-3.5-1.5-7-1.5-10.5 0V7z" fill="url(#so1)" stroke="#ffffff" stroke-opacity="0.55" stroke-width="0.7"/>
      <path d="M17.5 8.2c3.5 1.5 7 1.5 10.5 0v8.2c-3.5 1.5-7 1.5-10.5 0V8.2z" fill="url(#so2)" stroke="#ffffff" stroke-opacity="0.55" stroke-width="0.7"/>
      <path d="M4 17.8c3.5-1.5 7-1.5 10.5 0V26c-3.5-1.6-7-1.6-10.5 0v-8.2z" fill="url(#so3)" stroke="#ffffff" stroke-opacity="0.55" stroke-width="0.7"/>
      <path d="M17.5 19c3.5 1.5 7 1.5 10.5 0v8.2c-3.5 1.5-7 1.5-10.5 0V19z" fill="url(#so4)" stroke="#ffffff" stroke-opacity="0.55" stroke-width="0.7"/>
    </svg>
  `,
};

export const APP_ICONS: Record<string, string> = Object.fromEntries(
  Object.entries(RAW_ICONS).map(([key, svg]) => [key, toDataUri(svg)])
);

export function getAppIcon(key: string): string {
  return APP_ICONS[key] || APP_ICONS.myComputer;
}
