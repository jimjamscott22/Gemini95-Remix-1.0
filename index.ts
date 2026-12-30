/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */
import '@tailwindcss/browser';
import wallpaperUrl from './src/assets/images/wallpaper_y2k_glass_1798530543278.jpg';
import { getAppIcon } from './src/icons';
import {
  RETRO_PLAYLIST,
  RetroMp3Engine,
  type VisualizerMode,
  formatTime,
} from './src/mp3Visualizer';
import { systemSounds } from './src/systemSounds';

const dosInstances: Record<string, { initialized: boolean }> = {};
const initializedApps = new Set<string>();

const HOST_LS_PREFIX = '__ais_ls_gemini_95:';
const HOST_SS_PREFIX = '__ais_ss_gemini_95:';

function readNamespacedStorage(storage: Storage | undefined, prefix: string): Record<string, string> {
  const out: Record<string, string> = {};
  if (!storage) return out;
  try {
    for (let i = 0; i < storage.length; i++) {
      const k = storage.key(i);
      if (k && k.startsWith(prefix)) {
        const val = storage.getItem(k);
        if (val !== null) {
          out[k.slice(prefix.length)] = val;
        }
      }
    }
  } catch (err) {
    console.error('Failed reading host storage snapshot:', err);
  }
  return out;
}

function applyNamespacedStorageOp(
  storage: Storage | undefined,
  prefix: string,
  op: string,
  key?: unknown,
  value?: unknown
) {
  if (!storage) return;
  try {
    if (
      op === 'set' &&
      typeof key === 'string' &&
      key.length <= 512 &&
      typeof value === 'string' &&
      value.length <= 524288
    ) {
      storage.setItem(prefix + key, value);
    } else if (op === 'remove' && typeof key === 'string' && key.length <= 512) {
      storage.removeItem(prefix + key);
    } else if (op === 'clear') {
      const toRemove: string[] = [];
      for (let i = 0; i < storage.length; i++) {
        const k = storage.key(i);
        if (k && k.startsWith(prefix)) toRemove.push(k);
      }
      for (const k of toRemove) storage.removeItem(k);
    }
  } catch (err) {
    console.error('Failed syncing host storage:', err);
  }
}

function handlePreviewStorageMessage(event: MessageEvent, allowedWindow?: Window | null): boolean {
  const data = event.data;
  if (!data || data.__aisHostStorageSync !== true) return false;
  if (allowedWindow !== undefined && event.source !== allowedWindow) return false;
  if (event.origin !== 'null' && event.origin !== window.location.origin) return false;
  const target = data.area === 'session' ? window.sessionStorage : window.localStorage;
  const prefix = data.area === 'session' ? HOST_SS_PREFIX : HOST_LS_PREFIX;
  applyNamespacedStorageOp(target, prefix, String(data.op || ''), data.key, data.value);
  return true;
}

function safeJsonForInlineScript(obj: unknown): string {
  return JSON.stringify(obj)
    .replace(/</g, '\\u003c')
    .replace(/>/g, '\\u003e')
    .replace(/&/g, '\\u0026')
    .replace(/\u2028/g, '\\u2028')
    .replace(/\u2029/g, '\\u2029');
}

function buildHostStorageShimScript(): string {
  const initialLs =
    typeof window !== 'undefined' ? readNamespacedStorage(window.localStorage, HOST_LS_PREFIX) : {};
  const initialSs =
    typeof window !== 'undefined' ? readNamespacedStorage(window.sessionStorage, HOST_SS_PREFIX) : {};
  const seedJson = safeJsonForInlineScript({ ls: initialLs, ss: initialSs });
  return `<script>(function(){
  var seed = ${seedJson};
  function makeStorage(area, initObj) {
    var map = new Map(Object.entries(initObj || {}));
    function sync(op, key, value) {
      try {
        window.parent.postMessage({ __aisHostStorageSync: true, area: area, op: op, key: key, value: value }, "*");
      } catch (e) {}
    }
    var api = {
      getItem: function(k) { k = String(k); return map.has(k) ? map.get(k) : null; },
      setItem: function(k, v) { k = String(k); v = String(v); map.set(k, v); sync("set", k, v); },
      removeItem: function(k) { k = String(k); if (map.delete(k)) sync("remove", k); },
      clear: function() { map.clear(); sync("clear"); },
      key: function(i) { var keys = Array.from(map.keys()); return (i >= 0 && i < keys.length) ? keys[i] : null; }
    };
    Object.defineProperty(api, "length", { get: function() { return map.size; }, enumerable: false, configurable: true });
    return new Proxy(api, {
      get: function(target, prop) {
        if (prop in target) {
          var v = target[prop];
          return typeof v === "function" ? v.bind(target) : v;
        }
        if (typeof prop === "string" && map.has(prop)) return map.get(prop);
        return undefined;
      },
      set: function(target, prop, value) {
        if (typeof prop === "string" && !(prop in target)) {
          target.setItem(prop, value);
          return true;
        }
        return false;
      },
      deleteProperty: function(target, prop) {
        if (typeof prop === "string" && map.has(prop)) {
          target.removeItem(prop);
          return true;
        }
        return true;
      },
      has: function(target, prop) {
        return (prop in target) || (typeof prop === "string" && map.has(prop));
      },
      ownKeys: function() { return Array.from(map.keys()); },
      getOwnPropertyDescriptor: function(_target, prop) {
        if (typeof prop === "string" && map.has(prop)) {
          return { value: map.get(prop), writable: true, enumerable: true, configurable: true };
        }
        return undefined;
      }
    });
  }
  try {
    var ls = makeStorage("local", seed.ls);
    var ss = makeStorage("session", seed.ss);
    Object.defineProperty(window, "localStorage", { configurable: true, enumerable: true, get: function() { return ls; } });
    Object.defineProperty(window, "sessionStorage", { configurable: true, enumerable: true, get: function() { return ss; } });
  } catch (e) {}
  try {
    var cookieJar = "";
    Object.defineProperty(document, "cookie", {
      configurable: true,
      enumerable: true,
      get: function() { return cookieJar; },
      set: function(v) { cookieJar = String(v || "").split(";")[0]; }
    });
  } catch (e) {}
})();<\/script>`;
}

function injectShimIntoHtml(rawHtml: string, shimScript: string): string {
  const html = String(rawHtml || '');
  if (/<head\b[^>]*>/i.test(html)) {
    return html.replace(/<head\b[^>]*>/i, (m) => m + shimScript);
  }
  if (/<html\b[^>]*>/i.test(html)) {
    return html.replace(/<html\b[^>]*>/i, (m) => m + '<head>' + shimScript + '</head>');
  }
  if (/^\s*<!doctype\b[^>]*>/i.test(html)) {
    return html.replace(/^(\s*<!doctype\b[^>]*>)/i, `$1<head>${shimScript}</head>`);
  }
  return shimScript + html;
}

window.addEventListener('message', (event: MessageEvent) => {
  const browserFrame = document.getElementById('browser-frame') as HTMLIFrameElement | null;
  if (!browserFrame || event.source !== browserFrame.contentWindow) return;
  handlePreviewStorageMessage(event, browserFrame.contentWindow);
});

// --- Hydrate Early-2000s Wallpaper & Crystal SVG Icons ---
function hydrateVisualAssets(): void {
  if (wallpaperUrl) {
    document.documentElement.style.setProperty('--desktop-wallpaper', `url("${wallpaperUrl}")`);
  }
  document.querySelectorAll<HTMLImageElement>('img[data-icon]').forEach((img) => {
    const iconKey = img.dataset.icon;
    if (iconKey) {
      img.src = getAppIcon(iconKey);
    }
  });
}

hydrateVisualAssets();

// --- DOM Element References ---
const windows = document.querySelectorAll('.window') as NodeListOf<HTMLDivElement>;
const icons = document.querySelectorAll('.icon') as NodeListOf<HTMLElement>;
const startMenu = document.getElementById('start-menu') as HTMLDivElement;
const startButton = document.getElementById('start-button') as HTMLButtonElement;
const taskbarAppsContainer = document.getElementById('taskbar-apps') as HTMLDivElement;
const taskbarClock = document.getElementById('taskbar-clock') as HTMLDivElement | null;
const trayMp3Btn = document.getElementById('tray-mp3-btn') as HTMLButtonElement | null;
const trayMuteBtn = document.getElementById('tray-mute-btn') as HTMLButtonElement | null;
const showDesktopBtn = document.getElementById('show-desktop-btn') as HTMLButtonElement | null;
const paintAssistant = document.getElementById('paint-assistant') as HTMLDivElement;
const assistantBubble = paintAssistant?.querySelector('.assistant-bubble') as HTMLDivElement;

// --- State Variables ---
let activeWindow: HTMLDivElement | null = null;
let highestZIndex = 20;
const openApps = new Map<string, { windowEl: HTMLDivElement; taskbarButton: HTMLButtonElement }>();
let geminiInstance: any | null = null;
let paintCritiqueIntervalId: number | null = null;
const paintResizeObserverMap = new Map<Element, ResizeObserver>();

// --- Minesweeper State ---
let minesweeperTimerInterval: number | null = null;
let minesweeperTimeElapsed = 0;
let minesweeperFlagsPlaced = 0;
let minesweeperGameOver = false;
let minesweeperMineCount = 10;
let minesweeperGridSize = { rows: 9, cols: 9 };
let minesweeperFirstClick = true;

// --- Media Player (MP3 Engine + YouTube Player) State ---
let mp3Engine: RetroMp3Engine | null = null;
let mediaPlayerTab: 'mp3' | 'youtube' = 'mp3';
// @ts-ignore: YT is provided dynamically by YouTube IFrame API
const youtubePlayers: Record<string, YT.Player | null> = {};
let ytApiLoaded = false;
let ytApiLoadingPromise: Promise<void> | null = null;
const DEFAULT_YOUTUBE_VIDEO_ID = 'WXuK6gekU1Y';

const APP_TITLES: Record<string, string> = {
  myComputer: 'My Gemtop',
  chrome: 'Chrome',
  notepad: 'GemNotes',
  paint: 'GemPaint',
  doom: 'Doom II',
  gemini: 'Gemini Messenger',
  minesweeper: 'GemSweeper',
  imageViewer: 'Image Viewer',
  mediaPlayer: 'GemPlayer',
};

// --- Live Taskbar Clock ---
function updateClock(): void {
  if (!taskbarClock) return;
  const now = new Date();
  taskbarClock.textContent = now.toLocaleTimeString([], {
    hour: 'numeric',
    minute: '2-digit',
  });
}
updateClock();
window.setInterval(updateClock, 15000);

// --- Core Window Management ---
function bringToFront(windowElement: HTMLDivElement): void {
  if (activeWindow === windowElement) return;

  if (activeWindow) {
    activeWindow.classList.remove('active');
    const prevName = activeWindow.id;
    openApps.get(prevName)?.taskbarButton.classList.remove('active');
  }

  highestZIndex++;
  windowElement.style.zIndex = highestZIndex.toString();
  windowElement.classList.add('active');
  activeWindow = windowElement;

  const appNameRef = windowElement.id;
  openApps.get(appNameRef)?.taskbarButton.classList.add('active');

  if ((appNameRef === 'doom' || appNameRef === 'wolf3d') && dosInstances[appNameRef]) {
    const container = document.getElementById(`${appNameRef}-container`);
    const canvas = container?.querySelector('canvas');
    canvas?.focus();
  }
}

function toggleMaximize(windowElement: HTMLDivElement): void {
  windowElement.classList.toggle('maximized');
  bringToFront(windowElement);
  systemSounds.playWindowMaximize();
}

function minimizeAllWindows(): void {
  let hadVisible = false;
  openApps.forEach((data) => {
    if (data.windowEl.style.display !== 'none') hadVisible = true;
    data.windowEl.style.display = 'none';
    data.windowEl.classList.remove('active');
    data.taskbarButton.classList.remove('active');
  });
  activeWindow = null;
  if (hadVisible) {
    systemSounds.playWindowMinimize();
  }
}

function cascadeOpenWindows(): void {
  let idx = 0;
  openApps.forEach((data) => {
    data.windowEl.classList.remove('maximized');
    data.windowEl.style.display = 'flex';
    const x = Math.min(window.innerWidth - 360, 140 + idx * 34);
    const y = Math.min(window.innerHeight - 280, 32 + idx * 30);
    data.windowEl.style.left = `${Math.max(16, x)}px`;
    data.windowEl.style.top = `${Math.max(12, y)}px`;
    bringToFront(data.windowEl);
    idx++;
  });
  if (idx > 0) {
    systemSounds.playWindowOpen();
  }
}

function closeAllWindows(): void {
  const names = Array.from(openApps.keys());
  if (names.length > 0) {
    systemSounds.playWindowClose();
  }
  names.forEach((name) => closeApp(name, true));
}

async function openApp(appName: string, silent = false): Promise<void> {
  const windowElement = document.getElementById(appName) as HTMLDivElement | null;
  if (!windowElement) {
    console.error(`Window element not found for app: ${appName}`);
    return;
  }

  if (openApps.has(appName)) {
    const wasHidden = windowElement.style.display === 'none';
    windowElement.style.display = 'flex';
    bringToFront(windowElement);
    if (!silent) {
      if (wasHidden) systemSounds.playWindowOpen();
      else systemSounds.playButtonClick();
    }
    return;
  }

  if (!silent) {
    systemSounds.playWindowOpen();
  }

  windowElement.style.display = 'flex';
  windowElement.classList.add('active');
  bringToFront(windowElement);

  const taskbarButton = document.createElement('button');
  taskbarButton.type = 'button';
  taskbarButton.classList.add('taskbar-app');
  taskbarButton.dataset.appName = appName;

  const title = APP_TITLES[appName] || appName;
  const img = document.createElement('img');
  img.src = getAppIcon(appName);
  img.alt = title;
  taskbarButton.appendChild(img);

  const labelSpan = document.createElement('span');
  labelSpan.textContent = title;
  taskbarButton.appendChild(labelSpan);

  taskbarButton.addEventListener('click', () => {
    if (windowElement === activeWindow && windowElement.style.display !== 'none') {
      minimizeApp(appName);
    } else {
      const wasHidden = windowElement.style.display === 'none';
      windowElement.style.display = 'flex';
      bringToFront(windowElement);
      if (wasHidden) systemSounds.playWindowOpen();
      else systemSounds.playButtonClick();
    }
  });

  taskbarAppsContainer.appendChild(taskbarButton);
  openApps.set(appName, { windowEl: windowElement, taskbarButton });
  taskbarButton.classList.add('active');

  if (appName === 'chrome') {
    initAiBrowser(windowElement);
  } else if (appName === 'notepad') {
    await initNotepadStory(windowElement);
  } else if (appName === 'paint') {
    initSimplePaintApp(windowElement);
    if (paintAssistant) paintAssistant.classList.add('visible');
    if (assistantBubble) assistantBubble.textContent = 'Warming up my judging circuits...';
    if (paintCritiqueIntervalId) clearInterval(paintCritiqueIntervalId);
    paintCritiqueIntervalId = window.setInterval(critiquePaintDrawing, 15000);
  } else if (appName === 'doom' && !dosInstances['doom']) {
    const doomContainer = document.getElementById('doom-content') as HTMLDivElement;
    if (doomContainer) {
      doomContainer.innerHTML =
        '<iframe src="https://js-dos.com/games/doom.exe.html" width="100%" height="100%" frameborder="0" scrolling="no" allowfullscreen title="Doom II"></iframe>';
      dosInstances['doom'] = { initialized: true };
    }
  } else if (appName === 'gemini') {
    await initGeminiChat(windowElement);
  } else if (appName === 'minesweeper') {
    initMinesweeperGame(windowElement);
  } else if (appName === 'myComputer') {
    initMyComputer(windowElement);
  } else if (appName === 'mediaPlayer') {
    await initMediaPlayer(windowElement);
  }
}

function closeApp(appName: string, silent = false): void {
  const appData = openApps.get(appName);
  if (!appData) return;

  if (!silent) {
    systemSounds.playWindowClose();
  }

  const { windowEl, taskbarButton } = appData;
  windowEl.style.display = 'none';
  windowEl.classList.remove('active', 'maximized');
  taskbarButton.remove();
  openApps.delete(appName);

  if (dosInstances[appName]) {
    const container = document.getElementById(`${appName}-content`);
    if (container) container.innerHTML = '';
    delete dosInstances[appName];
  }

  if (appName === 'paint') {
    if (paintCritiqueIntervalId) {
      clearInterval(paintCritiqueIntervalId);
      paintCritiqueIntervalId = null;
      if (paintAssistant) paintAssistant.classList.remove('visible');
    }
    const paintContent = windowEl.querySelector('.window-content') as HTMLDivElement | null;
    if (paintContent && paintResizeObserverMap.has(paintContent)) {
      paintResizeObserverMap.get(paintContent)?.disconnect();
      paintResizeObserverMap.delete(paintContent);
    }
  }

  if (appName === 'minesweeper') {
    if (minesweeperTimerInterval) {
      clearInterval(minesweeperTimerInterval);
      minesweeperTimerInterval = null;
    }
  }

  if (appName === 'mediaPlayer') {
    if (mp3Engine) {
      mp3Engine.stop();
    }
    const player = youtubePlayers[appName];
    if (player) {
      try {
        if (typeof player.stopVideo === 'function') player.stopVideo();
        if (typeof player.destroy === 'function') player.destroy();
      } catch (e) {
        console.warn('Error destroying YouTube player:', e);
      }
      delete youtubePlayers[appName];
    }
  }

  if (activeWindow === windowEl) {
    activeWindow = null;
    let nextAppToActivate: HTMLDivElement | null = null;
    let maxZ = -1;
    openApps.forEach((data) => {
      if (data.windowEl.style.display === 'none') return;
      const z = parseInt(data.windowEl.style.zIndex || '0', 10);
      if (z > maxZ) {
        maxZ = z;
        nextAppToActivate = data.windowEl;
      }
    });
    if (nextAppToActivate) {
      bringToFront(nextAppToActivate);
    }
  }
}

function minimizeApp(appName: string, silent = false): void {
  const appData = openApps.get(appName);
  if (!appData) return;

  if (!silent) {
    systemSounds.playWindowMinimize();
  }

  const { windowEl, taskbarButton } = appData;
  windowEl.style.display = 'none';
  windowEl.classList.remove('active');
  taskbarButton.classList.remove('active');

  if (activeWindow === windowEl) {
    activeWindow = null;
    let nextAppToActivate: string | null = null;
    let maxZ = 0;
    openApps.forEach((data, name) => {
      if (data.windowEl.style.display !== 'none') {
        const z = parseInt(data.windowEl.style.zIndex || '0', 10);
        if (z > maxZ) {
          maxZ = z;
          nextAppToActivate = name;
        }
      }
    });
    if (nextAppToActivate) {
      bringToFront(openApps.get(nextAppToActivate)!.windowEl);
    }
  }
}

// --- Gemini Messenger Chat ---
async function initGeminiChat(windowElement: HTMLDivElement): Promise<void> {
  const historyDiv = windowElement.querySelector('.gemini-chat-history') as HTMLDivElement;
  const inputEl = windowElement.querySelector('.gemini-chat-input') as HTMLInputElement;
  const sendButton = windowElement.querySelector('.gemini-chat-send') as HTMLButtonElement;
  if (!historyDiv || !inputEl || !sendButton) return;

  function addChatMessage(container: HTMLDivElement, text: string, className = '') {
    const p = document.createElement('p');
    if (className) p.classList.add(className);
    p.textContent = text;
    container.appendChild(p);
    container.scrollTop = container.scrollHeight;
  }

  if (!initializedApps.has('gemini')) {
    initializedApps.add('gemini');
    addChatMessage(historyDiv, 'Gemini Messenger ready. Say hello below.', 'system-message');
  }

  const sendMessage = async () => {
    if (!geminiInstance) {
      const initSuccess = await initializeGeminiIfNeeded('initGeminiChat');
      if (!initSuccess) {
        addChatMessage(historyDiv, 'Error: Failed to initialize AI.', 'error-message');
        return;
      }
    }

    const message = inputEl.value.trim();
    if (!message) return;

    addChatMessage(historyDiv, `You: ${message}`, 'user-message');
    inputEl.value = '';
    inputEl.disabled = true;
    sendButton.disabled = true;

    try {
      // @ts-ignore
      const chat = geminiInstance.chats.create({ model: 'gemini-3.5-flash-lite', history: [] });
      // @ts-ignore
      const result = await chat.sendMessageStream({ message });
      addChatMessage(historyDiv, 'Gemini: ', 'gemini-message');
      const lastMessageElement = historyDiv.lastElementChild as HTMLParagraphElement | null;
      for await (const chunk of result) {
        const chunkText = chunk.text || '';
        if (lastMessageElement) {
          lastMessageElement.textContent += chunkText;
          historyDiv.scrollTop = historyDiv.scrollHeight;
        }
      }
    } catch (error: any) {
      addChatMessage(
        historyDiv,
        `Error: ${error.message || 'Failed to get response.'}`,
        'error-message'
      );
    } finally {
      inputEl.disabled = false;
      sendButton.disabled = false;
      inputEl.focus();
    }
  };

  sendButton.onclick = sendMessage;
  inputEl.onkeydown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      sendMessage();
    }
  };
  inputEl.disabled = false;
  sendButton.disabled = false;
  inputEl.focus();
}

// --- GemNotes Story Generator ---
async function initNotepadStory(windowElement: HTMLDivElement): Promise<void> {
  if (initializedApps.has('notepad')) return;
  initializedApps.add('notepad');

  const textarea = windowElement.querySelector('.notepad-textarea') as HTMLTextAreaElement;
  const storyButton = windowElement.querySelector('.notepad-story-button') as HTMLButtonElement;
  if (!textarea || !storyButton) return;

  storyButton.addEventListener('click', async () => {
    const currentText = textarea.value;
    textarea.value = currentText + '\n\nGenerating story... Please wait...\n\n';
    textarea.scrollTop = textarea.scrollHeight;
    storyButton.disabled = true;
    storyButton.textContent = 'Working...';
    try {
      if (!geminiInstance) {
        if (!(await initializeGeminiIfNeeded('initNotepadStory'))) {
          throw new Error('Failed to initialize Gemini API.');
        }
      }
      const prompt =
        'Write me a short creative story (250-300 words) with an unexpected twist ending. Make it engaging and suitable for all ages.';
      // @ts-ignore
      const result = await geminiInstance.models.generateContentStream({
        model: 'gemini-3.5-flash-lite',
        contents: prompt,
      });
      textarea.value = currentText + (currentText ? '\n\n' : '');
      for await (const chunk of result) {
        textarea.value += chunk.text || '';
        textarea.scrollTop = textarea.scrollHeight;
      }
      textarea.value += '\n\n';
    } catch (error: any) {
      textarea.value =
        currentText + '\n\nError: ' + (error.message || 'Failed to generate story.') + '\n\n';
    } finally {
      storyButton.disabled = false;
      storyButton.textContent = 'Generate Story';
      textarea.scrollTop = textarea.scrollHeight;
    }
  });
}

// --- Chrome Retro Browser ---
function initAiBrowser(windowElement: HTMLDivElement): void {
  if (initializedApps.has('chrome')) return;
  initializedApps.add('chrome');

  const addressBar = windowElement.querySelector('.browser-address-bar') as HTMLInputElement;
  const goButton = windowElement.querySelector('.browser-go-button') as HTMLButtonElement;
  const iframe = windowElement.querySelector('#browser-frame') as HTMLIFrameElement;
  const loadingEl = windowElement.querySelector('.browser-loading') as HTMLDivElement;
  const DIAL_UP_SOUND_URL = 'https://www.soundjay.com/communication/dial-up-modem-01.mp3';
  let dialUpAudio: HTMLAudioElement | null = null;

  if (!addressBar || !goButton || !iframe || !loadingEl) return;

  async function navigateToUrl(url: string): Promise<void> {
    if (!url.trim()) return;
    if (!url.startsWith('http://') && !url.startsWith('https://')) url = 'https://' + url;
    try {
      const urlObj = new URL(url);
      const domain = urlObj.hostname;
      const escapedDomain = String(domain)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;');

      loadingEl.innerHTML = `
        <p>Connecting to ${escapedDomain}...</p>
      `;
      loadingEl.style.display = 'flex';

      try {
        if (!dialUpAudio) {
          dialUpAudio = new Audio(DIAL_UP_SOUND_URL);
          dialUpAudio.loop = true;
        }
        await dialUpAudio.play();
      } catch {
        // Ignore audio autoplay rejection
      }

      try {
        if (!geminiInstance) {
          if (!(await initializeGeminiIfNeeded('initAiBrowser'))) {
            iframe.src = 'data:text/plain;charset=utf-8,AI Init Error';
            loadingEl.style.display = 'none';
            return;
          }
        }
        const websitePrompt = `
          Create a complete 90s-style website for the domain "${domain}".
          MUST include: 1 relevant image, garish 90s styling (neon, comic sans, tables), content specific to "${domain}", scrolling marquee, retro emoji/ascii, blinking text, visitor counter (9000+), "Under Construction" signs. Fun, humorous, 1996 feel. Image MUST match theme. No modern design.
        `;
        // @ts-ignore
        const result = await geminiInstance.models.generateContent({
          model: 'gemini-2.5-flash-image',
          contents: [{ role: 'user', parts: [{ text: websitePrompt }] }],
          config: { temperature: 0.9, responseModalities: ['TEXT', 'IMAGE'] },
        });
        let htmlContent = '';
        const images: string[] = [];
        if (result.candidates?.[0]?.content) {
          for (const part of result.candidates[0].content.parts) {
            if (part.text) htmlContent += part.text.replace(/```html|```/g, '').trim();
            else if (part.inlineData?.data) {
              images.push(
                `data:${part.inlineData.mimeType || 'image/png'};base64,${part.inlineData.data}`
              );
            }
          }
        }
        const safeDomain = String(domain || '')
          .replace(/&/g, '&amp;')
          .replace(/</g, '&lt;')
          .replace(/>/g, '&gt;')
          .replace(/"/g, '&quot;');
        if (!htmlContent.includes('<html')) {
          htmlContent = `<!DOCTYPE html><html><head><title>${safeDomain}</title><style>body{font-family:"Comic Sans MS";background:lime;color:blue;}marquee{background:yellow;color:red;}img{max-width:80%;display:block;margin:10px auto;border:3px ridge gray;}</style></head><body><marquee>Welcome to ${safeDomain}!</marquee><h1>${safeDomain}</h1><div>${htmlContent}</div></body></html>`;
        }
        if (images.length > 0 && !htmlContent.includes('<img src="data:')) {
          htmlContent = htmlContent.replace(/(<\/h1>)/i, `$1\n<img src="${images[0]}" alt="Site Image">`);
        }
        htmlContent = injectShimIntoHtml(htmlContent, buildHostStorageShimScript());
        iframe.src = 'data:text/html;charset=utf-8,' + encodeURIComponent(htmlContent);
        addressBar.value = url;
      } catch (e: any) {
        const safeMsg = String(e?.message || e || 'Unknown error')
          .replace(/&/g, '&amp;')
          .replace(/</g, '&lt;')
          .replace(/>/g, '&gt;');
        iframe.src =
          'data:text/html;charset=utf-8,' +
          encodeURIComponent(`<html><body>Error generating site: ${safeMsg}</body></html>`);
      } finally {
        loadingEl.style.display = 'none';
        if (dialUpAudio) {
          dialUpAudio.pause();
          dialUpAudio.currentTime = 0;
        }
      }
    } catch {
      iframe.src =
        'data:text/html;charset=utf-8,' +
        encodeURIComponent(
          '<html><body style="font-family:sans-serif;padding:24px;color:#123059;">Invalid URL entered. Try something like <b>https://example.com</b>.</body></html>'
        );
      loadingEl.style.display = 'none';
    }
  }

  goButton.addEventListener('click', () => navigateToUrl(addressBar.value));
  addressBar.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') navigateToUrl(addressBar.value);
  });
  addressBar.addEventListener('click', () => addressBar.select());
}

// --- GemPaint ---
async function critiquePaintDrawing(): Promise<void> {
  const paintWindow = document.getElementById('paint') as HTMLDivElement | null;
  if (!paintWindow || paintWindow.style.display === 'none') return;
  const canvas = paintWindow.querySelector('#paint-canvas') as HTMLCanvasElement | null;
  if (!canvas) return;
  if (!geminiInstance) {
    if (!(await initializeGeminiIfNeeded('critiquePaintDrawing'))) {
      if (assistantBubble) assistantBubble.textContent = 'Error: AI init failed!';
      return;
    }
  }
  try {
    if (assistantBubble) assistantBubble.textContent = 'Analyzing...';
    const imageDataUrl = canvas.toDataURL('image/jpeg', 0.8);
    const base64Data = imageDataUrl.split(',')[1];
    if (!base64Data) throw new Error('Failed to get base64 data.');
    const prompt = 'Critique this drawing with witty sarcasm (1-2 sentences).';
    const imagePart = { inlineData: { data: base64Data, mimeType: 'image/jpeg' } };
    // @ts-ignore
    const result = await geminiInstance.models.generateContent({
      model: 'gemini-3.8-flash',
      contents: [{ role: 'user', parts: [{ text: prompt }, imagePart] }],
    });
    const critique = result?.candidates?.[0]?.content?.parts?.[0]?.text?.trim() || 'Is this art?';
    if (assistantBubble) assistantBubble.textContent = critique;
  } catch (error: any) {
    if (assistantBubble) assistantBubble.textContent = `Critique Error: ${error.message}`;
  }
}

function initSimplePaintApp(windowElement: HTMLDivElement): void {
  const canvas = windowElement.querySelector('#paint-canvas') as HTMLCanvasElement;
  const toolbar = windowElement.querySelector('.paint-toolbar') as HTMLDivElement;
  const contentArea = windowElement.querySelector('.window-content') as HTMLDivElement;
  const colorSwatches = windowElement.querySelectorAll('.paint-color-swatch') as NodeListOf<HTMLButtonElement>;
  const sizeButtons = windowElement.querySelectorAll('.paint-size-button') as NodeListOf<HTMLButtonElement>;
  const clearButton = windowElement.querySelector('.paint-clear-button') as HTMLButtonElement;

  if (!canvas || !toolbar || !contentArea || !clearButton) return;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  let isDrawing = false;
  let lastX = 0;
  let lastY = 0;
  let currentStrokeStyle: string | CanvasGradient | CanvasPattern = '#111827';
  let currentLineWidth = 2;

  function resizeCanvas() {
    const rect = contentArea.getBoundingClientRect();
    const toolbarHeight = toolbar.offsetHeight;
    const newWidth = Math.floor(rect.width);
    const newHeight = Math.floor(rect.height - toolbarHeight);
    if (canvas.width === newWidth && canvas.height === newHeight && newWidth > 0 && newHeight > 0) return;

    canvas.width = newWidth > 0 ? newWidth : 1;
    canvas.height = newHeight > 0 ? newHeight : 1;
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.strokeStyle = currentStrokeStyle;
    ctx.lineWidth = currentLineWidth;
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
  }

  const resizeObserver = new ResizeObserver(resizeCanvas);
  resizeObserver.observe(contentArea);
  paintResizeObserverMap.set(contentArea, resizeObserver);
  resizeCanvas();

  if (initializedApps.has('paint')) return;
  initializedApps.add('paint');

  function getMousePos(canvasDom: HTMLCanvasElement, event: MouseEvent | TouchEvent) {
    const rect = canvasDom.getBoundingClientRect();
    const clientX = event instanceof MouseEvent ? event.clientX : event.touches[0].clientX;
    const clientY = event instanceof MouseEvent ? event.clientY : event.touches[0].clientY;
    return { x: clientX - rect.left, y: clientY - rect.top };
  }

  function startDrawing(e: MouseEvent | TouchEvent) {
    isDrawing = true;
    const pos = getMousePos(canvas, e);
    [lastX, lastY] = [pos.x, pos.y];
    ctx.beginPath();
    ctx.moveTo(lastX, lastY);
  }

  function draw(e: MouseEvent | TouchEvent) {
    if (!isDrawing) return;
    e.preventDefault();
    const pos = getMousePos(canvas, e);
    ctx.lineTo(pos.x, pos.y);
    ctx.stroke();
    [lastX, lastY] = [pos.x, pos.y];
  }

  function stopDrawing() {
    isDrawing = false;
  }

  canvas.addEventListener('mousedown', startDrawing);
  canvas.addEventListener('mousemove', draw);
  canvas.addEventListener('mouseup', stopDrawing);
  canvas.addEventListener('mouseleave', stopDrawing);
  canvas.addEventListener('touchstart', startDrawing, { passive: false });
  canvas.addEventListener('touchmove', draw, { passive: false });
  canvas.addEventListener('touchend', stopDrawing);
  canvas.addEventListener('touchcancel', stopDrawing);

  colorSwatches.forEach((swatch) => {
    swatch.addEventListener('click', () => {
      ctx.strokeStyle = swatch.dataset.color || 'black';
      currentStrokeStyle = ctx.strokeStyle;
      colorSwatches.forEach((s) => s.classList.remove('active'));
      swatch.classList.add('active');
      if (swatch.dataset.color === 'white') {
        const largeSizeButton = Array.from(sizeButtons).find((b) => b.dataset.size === '10');
        if (largeSizeButton) {
          ctx.lineWidth = 10;
          currentLineWidth = 10;
          sizeButtons.forEach((s) => s.classList.remove('active'));
          largeSizeButton.classList.add('active');
        }
      }
    });
  });

  sizeButtons.forEach((button) => {
    button.addEventListener('click', () => {
      ctx.lineWidth = parseInt(button.dataset.size || '2', 10);
      currentLineWidth = ctx.lineWidth;
      sizeButtons.forEach((s) => s.classList.remove('active'));
      button.classList.add('active');
    });
  });

  clearButton.addEventListener('click', () => {
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
  });

  windowElement.querySelector('.paint-color-swatch[data-color="black"]')?.classList.add('active');
  windowElement.querySelector('.paint-size-button[data-size="2"]')?.classList.add('active');
}

// --- GemSweeper ---
type MinesweeperCell = {
  isMine: boolean;
  isRevealed: boolean;
  isFlagged: boolean;
  adjacentMines: number;
  element: HTMLDivElement;
  row: number;
  col: number;
};

function initMinesweeperGame(windowElement: HTMLDivElement): void {
  const boardElement = windowElement.querySelector('#minesweeper-board') as HTMLDivElement;
  const flagCountElement = windowElement.querySelector('.minesweeper-flag-count') as HTMLDivElement;
  const timerElement = windowElement.querySelector('.minesweeper-timer') as HTMLDivElement;
  const resetButton = windowElement.querySelector('.minesweeper-reset-button') as HTMLButtonElement;
  const hintButton = windowElement.querySelector('.minesweeper-hint-button') as HTMLButtonElement;
  const commentaryElement = windowElement.querySelector('.minesweeper-commentary') as HTMLDivElement;
  if (!boardElement || !flagCountElement || !timerElement || !resetButton || !hintButton || !commentaryElement) {
    return;
  }

  let grid: MinesweeperCell[][] = [];

  function resetGame() {
    if (minesweeperTimerInterval) clearInterval(minesweeperTimerInterval);
    minesweeperTimerInterval = null;
    minesweeperTimeElapsed = 0;
    minesweeperFlagsPlaced = 0;
    minesweeperGameOver = false;
    minesweeperFirstClick = true;
    minesweeperMineCount = 10;
    minesweeperGridSize = { rows: 9, cols: 9 };
    timerElement.textContent = '⏱️ 0';
    flagCountElement.textContent = `🚩 ${minesweeperMineCount}`;
    resetButton.textContent = '🙂';
    commentaryElement.textContent = 'Click any tile to begin.';
    createGrid();
  }

  function createGrid() {
    boardElement.innerHTML = '';
    grid = [];
    boardElement.style.gridTemplateColumns = `repeat(${minesweeperGridSize.cols}, 24px)`;
    boardElement.style.gridTemplateRows = `repeat(${minesweeperGridSize.rows}, 24px)`;
    for (let r = 0; r < minesweeperGridSize.rows; r++) {
      const row: MinesweeperCell[] = [];
      for (let c = 0; c < minesweeperGridSize.cols; c++) {
        const cellElement = document.createElement('div');
        cellElement.classList.add('minesweeper-cell');
        const cellData: MinesweeperCell = {
          isMine: false,
          isRevealed: false,
          isFlagged: false,
          adjacentMines: 0,
          element: cellElement,
          row: r,
          col: c,
        };
        cellElement.addEventListener('click', () => handleCellClick(cellData));
        cellElement.addEventListener('contextmenu', (e) => {
          e.preventDefault();
          handleCellRightClick(cellData);
        });
        row.push(cellData);
        boardElement.appendChild(cellElement);
      }
      grid.push(row);
    }
  }

  function placeMines(firstClickRow: number, firstClickCol: number) {
    let minesPlaced = 0;
    while (minesPlaced < minesweeperMineCount) {
      const r = Math.floor(Math.random() * minesweeperGridSize.rows);
      const c = Math.floor(Math.random() * minesweeperGridSize.cols);
      if ((r === firstClickRow && c === firstClickCol) || grid[r][c].isMine) continue;
      grid[r][c].isMine = true;
      minesPlaced++;
    }
    for (let r = 0; r < minesweeperGridSize.rows; r++) {
      for (let c = 0; c < minesweeperGridSize.cols; c++) {
        if (!grid[r][c].isMine) grid[r][c].adjacentMines = countAdjacentMines(r, c);
      }
    }
  }

  function countAdjacentMines(row: number, col: number): number {
    let count = 0;
    for (let dr = -1; dr <= 1; dr++) {
      for (let dc = -1; dc <= 1; dc++) {
        if (dr === 0 && dc === 0) continue;
        const nr = row + dr;
        const nc = col + dc;
        if (
          nr >= 0 &&
          nr < minesweeperGridSize.rows &&
          nc >= 0 &&
          nc < minesweeperGridSize.cols &&
          grid[nr][nc].isMine
        ) {
          count++;
        }
      }
    }
    return count;
  }

  function handleCellClick(cell: MinesweeperCell) {
    if (minesweeperGameOver || cell.isRevealed || cell.isFlagged) return;
    if (minesweeperFirstClick && !minesweeperTimerInterval) {
      placeMines(cell.row, cell.col);
      minesweeperFirstClick = false;
      startTimer();
    }
    if (cell.isMine) gameOver(cell);
    else {
      revealCell(cell);
      checkWinCondition();
    }
  }

  function handleCellRightClick(cell: MinesweeperCell) {
    if (minesweeperGameOver || cell.isRevealed || (minesweeperFirstClick && !minesweeperTimerInterval)) return;
    cell.isFlagged = !cell.isFlagged;
    cell.element.textContent = cell.isFlagged ? '🚩' : '';
    minesweeperFlagsPlaced += cell.isFlagged ? 1 : -1;
    updateFlagCount();
    checkWinCondition();
  }

  function revealCell(cell: MinesweeperCell) {
    if (cell.isRevealed || cell.isFlagged || cell.isMine) return;
    cell.isRevealed = true;
    cell.element.classList.add('revealed');
    cell.element.textContent = '';
    if (cell.adjacentMines > 0) {
      cell.element.textContent = cell.adjacentMines.toString();
      cell.element.dataset.number = cell.adjacentMines.toString();
    } else {
      for (let dr = -1; dr <= 1; dr++) {
        for (let dc = -1; dc <= 1; dc++) {
          if (dr === 0 && dc === 0) continue;
          const nr = cell.row + dr;
          const nc = cell.col + dc;
          if (nr >= 0 && nr < minesweeperGridSize.rows && nc >= 0 && nc < minesweeperGridSize.cols) {
            const neighbor = grid[nr][nc];
            if (!neighbor.isRevealed && !neighbor.isFlagged) revealCell(neighbor);
          }
        }
      }
    }
  }

  function startTimer() {
    if (minesweeperTimerInterval) return;
    minesweeperTimeElapsed = 0;
    timerElement.textContent = '⏱️ 0';
    minesweeperTimerInterval = window.setInterval(() => {
      minesweeperTimeElapsed++;
      timerElement.textContent = `⏱️ ${minesweeperTimeElapsed}`;
    }, 1000);
  }

  function updateFlagCount() {
    flagCountElement.textContent = `🚩 ${minesweeperMineCount - minesweeperFlagsPlaced}`;
  }

  function gameOver(clickedMine: MinesweeperCell) {
    minesweeperGameOver = true;
    systemSounds.playErrorBeep();
    if (minesweeperTimerInterval) clearInterval(minesweeperTimerInterval);
    minesweeperTimerInterval = null;
    resetButton.textContent = '😵';
    grid.forEach((row) =>
      row.forEach((cell) => {
        if (cell.isMine) {
          cell.element.classList.add('mine', 'revealed');
          cell.element.textContent = '💣';
        }
        if (!cell.isMine && cell.isFlagged) cell.element.textContent = '❌';
      })
    );
    clickedMine.element.classList.add('exploded');
    clickedMine.element.textContent = '💥';
  }

  function checkWinCondition() {
    if (minesweeperGameOver) return;
    let revealedCount = 0;
    let correctlyFlaggedMines = 0;
    grid.forEach((row) =>
      row.forEach((cell) => {
        if (cell.isRevealed && !cell.isMine) revealedCount++;
        if (cell.isFlagged && cell.isMine) correctlyFlaggedMines++;
      })
    );
    const totalNonMineCells = minesweeperGridSize.rows * minesweeperGridSize.cols - minesweeperMineCount;
    if (
      revealedCount === totalNonMineCells ||
      (correctlyFlaggedMines === minesweeperMineCount && minesweeperFlagsPlaced === minesweeperMineCount)
    ) {
      minesweeperGameOver = true;
      systemSounds.playSuccessChime();
      if (minesweeperTimerInterval) clearInterval(minesweeperTimerInterval);
      minesweeperTimerInterval = null;
      resetButton.textContent = '😎';
      commentaryElement.textContent = 'Board cleared!';
      if (revealedCount === totalNonMineCells) {
        grid.forEach((row) =>
          row.forEach((cell) => {
            if (cell.isMine && !cell.isFlagged) {
              cell.isFlagged = true;
              cell.element.textContent = '🚩';
              minesweeperFlagsPlaced++;
            }
          })
        );
        updateFlagCount();
      }
    }
  }

  function getBoardStateAsText(): string {
    let boardString = `Flags: ${minesweeperMineCount - minesweeperFlagsPlaced}, Time: ${minesweeperTimeElapsed}s\nGrid (H=Hidden,F=Flag,Num=Mines):\n`;
    grid.forEach((row) => {
      row.forEach((cell) => {
        if (cell.isFlagged) boardString += ' F ';
        else if (!cell.isRevealed) boardString += ' H ';
        else if (cell.adjacentMines > 0) boardString += ` ${cell.adjacentMines} `;
        else boardString += ' _ ';
      });
      boardString += '\n';
    });
    return boardString;
  }

  async function getAiHint() {
    if (minesweeperGameOver || minesweeperFirstClick) {
      commentaryElement.textContent = 'Click a tile first!';
      return;
    }
    hintButton.disabled = true;
    hintButton.textContent = '...';
    commentaryElement.textContent = 'Thinking...';
    if (!geminiInstance) {
      if (!(await initializeGeminiIfNeeded('getAiHint'))) {
        commentaryElement.textContent = 'AI Init Error.';
        hintButton.disabled = false;
        hintButton.textContent = 'Hint';
        return;
      }
    }
    try {
      const boardState = getBoardStateAsText();
      const prompt = `Minesweeper state:\n${boardState}\nShort, witty hint (1-2 sentences) for a safe move or dangerous area. Don't reveal exact mines unless certain. Hint:`;
      // @ts-ignore
      const result = await geminiInstance.models.generateContent({
        model: 'gemini-3.5-flash-lite',
        contents: [{ role: 'user', parts: [{ text: prompt }] }],
        config: { temperature: 0.7 },
      });
      const hintText = result?.candidates?.[0]?.content?.parts?.[0]?.text?.trim() || 'Try a corner tile!';
      commentaryElement.textContent = hintText;
    } catch (error: any) {
      commentaryElement.textContent = `Hint Error: ${error.message}`;
    } finally {
      hintButton.disabled = false;
      hintButton.textContent = 'Hint';
    }
  }

  resetButton.onclick = resetGame;
  hintButton.onclick = getAiHint;
  resetGame();
}

// --- My Gemtop Explorer ---
function initMyComputer(windowElement: HTMLDivElement): void {
  const cDriveIcon = windowElement.querySelector('#c-drive-icon') as HTMLDivElement;
  const cDriveContent = windowElement.querySelector('#c-drive-content') as HTMLDivElement;
  const secretImageIcon = windowElement.querySelector('#secret-image-icon') as HTMLDivElement;
  const backBtn = windowElement.querySelector('#explorer-back-btn') as HTMLButtonElement | null;
  const pathText = windowElement.querySelector('#explorer-path-text') as HTMLDivElement | null;
  if (!cDriveIcon || !cDriveContent || !secretImageIcon) return;

  const showRoot = () => {
    cDriveIcon.style.display = 'inline-flex';
    cDriveContent.style.display = 'none';
    if (backBtn) backBtn.disabled = true;
    if (pathText) pathText.textContent = 'My Gemtop';
  };

  const showCDrive = () => {
    cDriveIcon.style.display = 'none';
    cDriveContent.style.display = 'block';
    if (backBtn) backBtn.disabled = false;
    if (pathText) pathText.textContent = 'My Gemtop \\ Local Disk (C:)';
  };

  showRoot();

  if (initializedApps.has('myComputer')) return;
  initializedApps.add('myComputer');

  cDriveIcon.addEventListener('click', showCDrive);
  backBtn?.addEventListener('click', showRoot);

  secretImageIcon.addEventListener('click', () => {
    const imageViewerImg = document.getElementById('image-viewer-img') as HTMLImageElement | null;
    const imageViewerFallback = document.getElementById('image-viewer-fallback') as HTMLDivElement | null;
    const imageViewerTitle = document.getElementById('image-viewer-title') as HTMLSpanElement | null;
    if (!imageViewerImg || !imageViewerTitle) return;

    if (imageViewerFallback) imageViewerFallback.style.display = 'none';
    imageViewerImg.style.display = 'block';
    imageViewerImg.onerror = () => {
      imageViewerImg.style.display = 'none';
      if (imageViewerFallback) imageViewerFallback.style.display = 'block';
    };
    imageViewerImg.src = 'https://storage.googleapis.com/gemini-95-icons/%40ammaar%2B%40olacombe.png';
    imageViewerImg.alt = 'dontshowthistoanyone.jpg';
    imageViewerTitle.textContent = 'dontshowthistoanyone.jpg — Image Viewer';
    openApp('imageViewer');
  });
}

// --- GemPlayer: Retro MP3 Visualizer Skin + Preserved YouTube Video Mode ---
function loadYouTubeApi(): Promise<void> {
  if (ytApiLoaded) return Promise.resolve();
  if (ytApiLoadingPromise) return ytApiLoadingPromise;

  ytApiLoadingPromise = new Promise((resolve, reject) => {
    // @ts-ignore
    if (window.YT && window.YT.Player) {
      ytApiLoaded = true;
      resolve();
      return;
    }
    const tag = document.createElement('script');
    tag.src = 'https://www.youtube.com/iframe_api';
    tag.onerror = () => {
      ytApiLoadingPromise = null;
      reject(new Error('YouTube API script load failed'));
    };
    const firstScriptTag = document.getElementsByTagName('script')[0];
    firstScriptTag.parentNode!.insertBefore(tag, firstScriptTag);

    // @ts-ignore
    window.onYouTubeIframeAPIReady = () => {
      ytApiLoaded = true;
      ytApiLoadingPromise = null;
      resolve();
    };
    setTimeout(() => {
      if (!ytApiLoaded) {
        // @ts-ignore
        if (window.onYouTubeIframeAPIReady) window.onYouTubeIframeAPIReady = null;
        ytApiLoadingPromise = null;
        reject(new Error('YouTube API load timeout'));
      }
    }, 10000);
  });
  return ytApiLoadingPromise;
}

function getYouTubeVideoId(urlOrId: string): string | null {
  if (!urlOrId) return null;
  if (/^[a-zA-Z0-9_-]{11}$/.test(urlOrId)) return urlOrId;
  const regExp = /^.*(?:youtu\.be\/|v\/|u\/\w\/|embed\/|watch\?v=|\&v=)([^#\&\?]{11}).*/;
  const match = urlOrId.match(regExp);
  return match && match[1] ? match[1] : null;
}

async function initMediaPlayer(windowElement: HTMLDivElement): Promise<void> {
  if (initializedApps.has('mediaPlayer')) return;
  initializedApps.add('mediaPlayer');

  const appName = windowElement.id;
  const vizCanvas = windowElement.querySelector('#mp3-visualizer-canvas') as HTMLCanvasElement | null;
  const vuCanvas = windowElement.querySelector('#mp3-vu-canvas') as HTMLCanvasElement | null;
  const lcdTime = windowElement.querySelector('#mp3-lcd-time') as HTMLDivElement | null;
  const lcdMeta = windowElement.querySelector('#mp3-lcd-meta') as HTMLDivElement | null;
  const marqueeEl = windowElement.querySelector('#mp3-track-marquee') as HTMLDivElement | null;
  const statusEl = windowElement.querySelector('#mp3-status-text') as HTMLSpanElement | null;
  const seekTrack = windowElement.querySelector('#mp3-seek-track') as HTMLDivElement | null;
  const seekFill = windowElement.querySelector('#mp3-seek-fill') as HTMLDivElement | null;
  const durationLabel = windowElement.querySelector('#mp3-duration-label') as HTMLSpanElement | null;
  const playlistList = windowElement.querySelector('#mp3-playlist-list') as HTMLDivElement | null;

  const playButton = windowElement.querySelector('#media-player-play') as HTMLButtonElement;
  const pauseButton = windowElement.querySelector('#media-player-pause') as HTMLButtonElement;
  const stopButton = windowElement.querySelector('#media-player-stop') as HTMLButtonElement;
  const prevButton = windowElement.querySelector('#media-player-prev') as HTMLButtonElement;
  const nextButton = windowElement.querySelector('#media-player-next') as HTMLButtonElement;
  const muteButton = windowElement.querySelector('#mp3-mute-btn') as HTMLButtonElement;
  const volumeSlider = windowElement.querySelector('#mp3-volume-slider') as HTMLInputElement;

  const tabMp3 = windowElement.querySelector('#mp3-tab-visualizer') as HTMLButtonElement;
  const tabYoutube = windowElement.querySelector('#mp3-tab-youtube') as HTMLButtonElement;
  const vizPanel = windowElement.querySelector('#mp3-visualizer-panel') as HTMLDivElement;
  const lcdPanel = windowElement.querySelector('#mp3-lcd-panel') as HTMLDivElement;
  const ytPanel = windowElement.querySelector('#mp3-youtube-panel') as HTMLDivElement;
  const toggleEqBtn = windowElement.querySelector('#mp3-toggle-eq') as HTMLButtonElement;
  const togglePlBtn = windowElement.querySelector('#mp3-toggle-pl') as HTMLButtonElement;
  const eqDrawer = windowElement.querySelector('#mp3-eq-drawer') as HTMLDivElement;
  const plDrawer = windowElement.querySelector('#mp3-playlist-drawer') as HTMLDivElement;

  const urlInput = windowElement.querySelector('.media-player-input') as HTMLInputElement;
  const loadButton = windowElement.querySelector('.media-player-load-button') as HTMLButtonElement;
  const playerContainerDivId = `youtube-player-${appName}`;
  const playerDiv = windowElement.querySelector(`#${playerContainerDivId}`) as HTMLDivElement;

  if (!vizCanvas || !playButton || !pauseButton || !stopButton) return;

  // Render Retro MP3 Playlist
  const renderPlaylist = (activeIdx: number) => {
    if (!playlistList) return;
    playlistList.innerHTML = '';
    RETRO_PLAYLIST.forEach((track, idx) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `mp3-playlist-item${idx === activeIdx ? ' active' : ''}`;

      const nameSpan = document.createElement('span');
      nameSpan.textContent = `${String(idx + 1).padStart(2, '0')}. ${track.artist} — ${track.title}`;

      const durSpan = document.createElement('span');
      durSpan.className = 'mp3-playlist-dur';
      durSpan.textContent = formatTime(track.durationSec);

      btn.appendChild(nameSpan);
      btn.appendChild(durSpan);
      btn.addEventListener('click', () => {
        mp3Engine?.selectTrack(idx, true);
      });
      playlistList.appendChild(btn);
    });
  };

  const syncMuteIcons = (muted: boolean) => {
    const glyph = muted ? '🔇' : '🔊';
    if (muteButton) muteButton.textContent = glyph;
    if (trayMuteBtn) trayMuteBtn.textContent = glyph;
  };

  mp3Engine = new RetroMp3Engine(vizCanvas, vuCanvas, {
    onStateChange: (state) => {
      const track = RETRO_PLAYLIST[state.trackIndex];
      if (lcdTime) lcdTime.textContent = formatTime(state.elapsedSec);
      if (lcdMeta) lcdMeta.textContent = `${track.bitrate} · 44 kHz`;
      if (durationLabel) durationLabel.textContent = formatTime(state.durationSec);
      if (marqueeEl) {
        marqueeEl.textContent = `${String(state.trackIndex + 1).padStart(2, '0')}. ${track.artist} — ${track.title} [${track.genre}]`;
      }
      if (statusEl) {
        statusEl.textContent = state.isPlaying
          ? `PLAYING · ${state.vizMode.toUpperCase()}`
          : 'STANDBY · CLICK PLAY FOR SYNTH AUDIO';
      }
      if (seekFill) {
        const pct = state.durationSec > 0 ? (state.elapsedSec / state.durationSec) * 100 : 0;
        seekFill.style.width = `${Math.min(100, Math.max(0, pct))}%`;
      }
      if (mediaPlayerTab === 'mp3') {
        playButton.disabled = state.isPlaying;
        pauseButton.disabled = !state.isPlaying;
        stopButton.disabled = !state.isPlaying && state.elapsedSec === 0;
      }
      syncMuteIcons(state.isMuted);
      renderPlaylist(state.trackIndex);
    },
  });

  // Visualizer Preset Buttons
  const presetBtns = windowElement.querySelectorAll<HTMLButtonElement>('.mp3-viz-preset');
  presetBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      const mode = btn.dataset.vizMode as VisualizerMode | undefined;
      if (!mode) return;
      mp3Engine?.setVisualizerMode(mode);
      presetBtns.forEach((b) => b.classList.toggle('active', b === btn));
    });
  });

  // Clicking the visualizer canvas cycles through visualizer skins
  vizCanvas.addEventListener('click', () => {
    const nextMode = mp3Engine?.cycleVisualizerMode();
    if (!nextMode) return;
    presetBtns.forEach((b) => b.classList.toggle('active', b.dataset.vizMode === nextMode));
  });

  // 5-Band EQ Controls
  const eqSliders = windowElement.querySelectorAll<HTMLInputElement>('input[data-eq-band]');
  const eqPresetBtns = windowElement.querySelectorAll<HTMLButtonElement>('.mp3-eq-preset-btn');

  eqSliders.forEach((slider) => {
    slider.addEventListener('input', () => {
      const bandIdx = parseInt(slider.dataset.eqBand || '0', 10);
      mp3Engine?.setEqBand(bandIdx, parseFloat(slider.value));
      eqPresetBtns.forEach((b) => b.classList.remove('active'));
    });
  });

  eqPresetBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      const preset = btn.dataset.eqPreset || 'flat';
      const gains = mp3Engine?.applyEqPreset(preset) || [];
      gains.forEach((g, idx) => {
        const slider = windowElement.querySelector<HTMLInputElement>(`input[data-eq-band="${idx}"]`);
        if (slider) slider.value = String(g);
      });
      eqPresetBtns.forEach((b) => b.classList.toggle('active', b === btn));
    });
  });

  // Drawer toggles
  toggleEqBtn?.addEventListener('click', () => {
    const visible = eqDrawer.style.display !== 'none';
    eqDrawer.style.display = visible ? 'none' : 'block';
    toggleEqBtn.classList.toggle('active', !visible);
  });

  togglePlBtn?.addEventListener('click', () => {
    const visible = plDrawer.style.display !== 'none';
    plDrawer.style.display = visible ? 'none' : 'block';
    togglePlBtn.classList.toggle('active', !visible);
  });

  // Interactive Seek Scrubber
  seekTrack?.addEventListener('click', (e) => {
    if (mediaPlayerTab !== 'mp3') return;
    const rect = seekTrack.getBoundingClientRect();
    const pct = (e.clientX - rect.left) / rect.width;
    mp3Engine?.seekPercent(pct);
  });

  // Volume & Mute
  volumeSlider?.addEventListener('input', () => {
    const vol = parseInt(volumeSlider.value, 10) / 100;
    mp3Engine?.setVolume(vol);
  });

  muteButton?.addEventListener('click', () => {
    mp3Engine?.toggleMute();
  });

  // --- YouTube Sub-Controller (Lazy Loaded Only When Switched to YouTube Tab) ---
  let ytInitialized = false;

  const showPlayerMessage = (message: string, isError = false) => {
    const player = youtubePlayers[appName];
    if (player) {
      try {
        if (typeof player.destroy === 'function') player.destroy();
      } catch {
        // Ignore cleanup errors
      }
      delete youtubePlayers[appName];
    }
    const statusP = document.createElement('p');
    statusP.className = 'media-player-status-message';
    statusP.style.color = isError ? '#ff7a88' : '#9ec8ed';
    statusP.textContent = String(message || '');
    playerDiv.replaceChildren(statusP);
  };

  const createYouTubePlayer = (videoId: string) => {
    const existing = youtubePlayers[appName];
    if (existing) {
      try {
        if (typeof existing.destroy === 'function') existing.destroy();
      } catch {
        // Ignore
      }
    }
    playerDiv.innerHTML = '';
    try {
      // @ts-ignore
      youtubePlayers[appName] = new YT.Player(playerContainerDivId, {
        height: '100%',
        width: '100%',
        videoId,
        playerVars: {
          playsinline: 1,
          autoplay: 1,
          controls: 1,
          modestbranding: 1,
          rel: 0,
          fs: 0,
          origin: window.location.origin,
        },
        events: {
          onError: (event: any) => {
            const errorMessages: Record<number, string> = {
              2: 'Invalid video ID.',
              5: 'HTML5 Player error.',
              100: 'Video not found or private.',
              101: 'Playback disallowed.',
              150: 'Playback disallowed.',
            };
            showPlayerMessage(errorMessages[event.data] || `Playback Error (Code: ${event.data})`, true);
          },
        },
      });
    } catch (error: any) {
      showPlayerMessage(`Failed to create video player: ${error.message}`, true);
    }
  };

  const ensureYouTubeReady = async () => {
    if (ytInitialized) return;
    ytInitialized = true;
    showPlayerMessage('Connecting to YouTube...');
    try {
      await loadYouTubeApi();
      createYouTubePlayer(DEFAULT_YOUTUBE_VIDEO_ID);
    } catch (error: any) {
      showPlayerMessage(`Could not load YouTube API: ${error.message}`, true);
    }
  };

  loadButton?.addEventListener('click', async () => {
    const videoId = getYouTubeVideoId(urlInput.value.trim());
    if (!videoId) {
      showPlayerMessage('Invalid YouTube URL or Video ID.', true);
      return;
    }
    showPlayerMessage('Loading video...');
    try {
      await loadYouTubeApi();
      createYouTubePlayer(videoId);
    } catch (error: any) {
      showPlayerMessage(`Could not load YouTube API: ${error.message}`, true);
    }
  });

  // Tab Switching (MP3 Visualizer <-> YouTube Video)
  const switchTab = (nextTab: 'mp3' | 'youtube') => {
    mediaPlayerTab = nextTab;
    tabMp3.classList.toggle('active', nextTab === 'mp3');
    tabYoutube.classList.toggle('active', nextTab === 'youtube');
    vizPanel.style.display = nextTab === 'mp3' ? 'flex' : 'none';
    lcdPanel.style.display = nextTab === 'mp3' ? 'flex' : 'none';
    ytPanel.style.display = nextTab === 'youtube' ? 'flex' : 'none';
    toggleEqBtn.style.display = nextTab === 'mp3' ? 'inline-flex' : 'none';
    togglePlBtn.style.display = nextTab === 'mp3' ? 'inline-flex' : 'none';

    if (nextTab === 'youtube') {
      mp3Engine?.pause();
      playButton.disabled = false;
      pauseButton.disabled = false;
      stopButton.disabled = false;
      ensureYouTubeReady();
    } else {
      const player = youtubePlayers[appName];
      // @ts-ignore
      if (player && typeof player.pauseVideo === 'function') player.pauseVideo();
      const s = mp3Engine?.getState();
      if (s) {
        playButton.disabled = s.isPlaying;
        pauseButton.disabled = !s.isPlaying;
        stopButton.disabled = !s.isPlaying && s.elapsedSec === 0;
      }
    }
  };

  tabMp3?.addEventListener('click', () => switchTab('mp3'));
  tabYoutube?.addEventListener('click', () => switchTab('youtube'));

  // Unified Transport Buttons
  playButton.addEventListener('click', () => {
    if (mediaPlayerTab === 'mp3') {
      mp3Engine?.play();
    } else {
      const player = youtubePlayers[appName];
      // @ts-ignore
      if (player && typeof player.playVideo === 'function') player.playVideo();
    }
  });

  pauseButton.addEventListener('click', () => {
    if (mediaPlayerTab === 'mp3') {
      mp3Engine?.pause();
    } else {
      const player = youtubePlayers[appName];
      // @ts-ignore
      if (player && typeof player.pauseVideo === 'function') player.pauseVideo();
    }
  });

  stopButton.addEventListener('click', () => {
    if (mediaPlayerTab === 'mp3') {
      mp3Engine?.stop();
    } else {
      const player = youtubePlayers[appName];
      // @ts-ignore
      if (player && typeof player.stopVideo === 'function') player.stopVideo();
    }
  });

  prevButton?.addEventListener('click', () => {
    if (mediaPlayerTab === 'mp3') mp3Engine?.prevTrack();
  });

  nextButton?.addEventListener('click', () => {
    if (mediaPlayerTab === 'mp3') mp3Engine?.nextTrack();
  });
}

// --- Gemini API Proxy Initialization ---
async function initializeGeminiIfNeeded(context: string): Promise<boolean> {
  if (geminiInstance) return true;
  try {
    const module = await import('./genaiProxy');
    // @ts-ignore
    const GoogleAIClass = module.GoogleGenAI;
    if (typeof GoogleAIClass !== 'function') throw new Error('GoogleGenAI constructor not found.');
    // @ts-ignore
    geminiInstance = new GoogleAIClass({ apiKey: 'server-side' });
    return true;
  } catch (error: any) {
    console.error(`Failed Gemini initialization in ${context}:`, error);
    return false;
  }
}

// --- Desktop, Start Menu, Taskbar Tray & Window Drag Listeners ---
icons.forEach((icon) => {
  icon.addEventListener('click', () => {
    const appName = icon.getAttribute('data-app');
    if (appName) {
      openApp(appName);
      startMenu.classList.remove('active');
    }
  });
});

document.querySelectorAll<HTMLElement>('.start-menu-item, .start-menu-place[data-app]').forEach((item) => {
  item.addEventListener('click', () => {
    const appName = item.getAttribute('data-app');
    if (appName) openApp(appName);
    startMenu.classList.remove('active');
  });
});

document.getElementById('start-action-tile')?.addEventListener('click', () => {
  cascadeOpenWindows();
  startMenu.classList.remove('active');
});

document.getElementById('start-action-desktop')?.addEventListener('click', () => {
  minimizeAllWindows();
  startMenu.classList.remove('active');
});

document.getElementById('start-action-close-all')?.addEventListener('click', () => {
  closeAllWindows();
  startMenu.classList.remove('active');
});

trayMp3Btn?.addEventListener('click', () => {
  openApp('mediaPlayer');
});

trayMuteBtn?.addEventListener('click', () => {
  const nextMuted = systemSounds.toggleMute();
  if (mp3Engine) {
    const mp3Muted = mp3Engine.getState().isMuted;
    if (mp3Muted !== nextMuted) {
      mp3Engine.toggleMute();
    }
  }
  const glyph = nextMuted ? '🔇' : '🔊';
  if (trayMuteBtn) trayMuteBtn.textContent = glyph;
  const mp3MuteBtn = document.getElementById('mp3-mute-btn');
  if (mp3MuteBtn) mp3MuteBtn.textContent = glyph;
  if (!nextMuted) {
    systemSounds.playButtonClick();
  }
});

showDesktopBtn?.addEventListener('click', () => {
  minimizeAllWindows();
});

startButton.addEventListener('click', (e) => {
  e.stopPropagation();
  const willOpen = !startMenu.classList.contains('active');
  startMenu.classList.toggle('active');
  if (willOpen) {
    highestZIndex++;
    startMenu.style.zIndex = highestZIndex.toString();
    systemSounds.playStartMenuOpen();
  } else {
    systemSounds.playButtonClick();
  }
});

document.addEventListener('click', (e) => {
  const target = e.target as Element | null;
  if (target) {
    const clickable = target.closest('button, .window-icon, .minesweeper-cell');
    const hasDedicatedSound = target.closest(
      '.window-close, .window-minimize, .window-maximize, .taskbar-app, #start-button, .icon[data-app], .start-menu-item[data-app], .start-menu-place[data-app], #tray-mp3-btn, #tray-mute-btn, #show-desktop-btn, #start-action-close-all, #start-action-desktop, #start-action-tile'
    );
    if (clickable && !hasDedicatedSound && !(clickable as HTMLButtonElement).disabled) {
      systemSounds.playButtonClick();
    }
  }

  if (
    startMenu.classList.contains('active') &&
    !startMenu.contains(e.target as Node) &&
    !startButton.contains(e.target as Node)
  ) {
    startMenu.classList.remove('active');
  }
});

windows.forEach((windowElement, index) => {
  const titleBar = windowElement.querySelector('.window-titlebar') as HTMLDivElement | null;
  const closeButton = windowElement.querySelector('.window-close') as HTMLButtonElement | null;
  const minimizeButton = windowElement.querySelector('.window-minimize') as HTMLButtonElement | null;
  const maximizeButton = windowElement.querySelector('.window-maximize') as HTMLButtonElement | null;

  windowElement.addEventListener('mousedown', () => bringToFront(windowElement), true);

  closeButton?.addEventListener('click', (e) => {
    e.stopPropagation();
    closeApp(windowElement.id);
  });

  minimizeButton?.addEventListener('click', (e) => {
    e.stopPropagation();
    minimizeApp(windowElement.id);
  });

  maximizeButton?.addEventListener('click', (e) => {
    e.stopPropagation();
    toggleMaximize(windowElement);
  });

  if (titleBar) {
    titleBar.addEventListener('dblclick', (e) => {
      if ((e.target as Element).closest('.window-control-button')) return;
      toggleMaximize(windowElement);
    });

    let isDragging = false;
    let dragOffsetX = 0;
    let dragOffsetY = 0;

    const dragWindow = (e: MouseEvent) => {
      if (!isDragging) return;
      let x = e.clientX - dragOffsetX;
      let y = e.clientY - dragOffsetY;
      const taskbarHeight = 42;
      const maxY = window.innerHeight - 36 - taskbarHeight;
      const minX = -(windowElement.offsetWidth - 80);
      const maxXAdjusted = window.innerWidth - 80;
      x = Math.max(minX, Math.min(x, maxXAdjusted));
      y = Math.max(0, Math.min(y, maxY));
      windowElement.style.left = `${x}px`;
      windowElement.style.top = `${y}px`;
    };

    const stopDragging = () => {
      if (!isDragging) return;
      isDragging = false;
      titleBar.style.cursor = 'grab';
      document.removeEventListener('mousemove', dragWindow);
    };

    titleBar.addEventListener('mousedown', (e: MouseEvent) => {
      if ((e.target as Element).closest('.window-control-button')) return;
      if (windowElement.classList.contains('maximized')) return;
      isDragging = true;
      bringToFront(windowElement);
      const rect = windowElement.getBoundingClientRect();
      dragOffsetX = e.clientX - rect.left;
      dragOffsetY = e.clientY - rect.top;
      titleBar.style.cursor = 'grabbing';
      document.addEventListener('mousemove', dragWindow);
      document.addEventListener('mouseup', stopDragging, { once: true });
    });
  }

  // Clean staggered initial positions clear of the left icon column
  const staggerX = Math.min(Math.max(150, 210 + (index % 4) * 42), Math.max(150, window.innerWidth - 520));
  const staggerY = 36 + (index % 4) * 28;
  windowElement.style.left = `${staggerX}px`;
  windowElement.style.top = `${staggerY}px`;
});

// Auto-showcase GemPlayer MP3 Visualizer Skin on load, positioned clear of desktop icons
const mediaPlayerEl = document.getElementById('mediaPlayer') as HTMLDivElement | null;
if (mediaPlayerEl) {
  const idealLeft = Math.max(210, Math.floor((window.innerWidth - 560) / 2) + 48);
  const idealTop = Math.max(28, Math.floor((window.innerHeight - 42 - 525) / 2));
  mediaPlayerEl.style.left = `${Math.min(idealLeft, Math.max(16, window.innerWidth - 576))}px`;
  mediaPlayerEl.style.top = `${idealTop}px`;
  openApp('mediaPlayer', true);
}
