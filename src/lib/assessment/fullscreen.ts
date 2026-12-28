/** Browser Fullscreen API with the prefixed names older desktop Safari uses. Client only. */
type FullscreenDocument = Document & {
  webkitFullscreenEnabled?: boolean;
  webkitFullscreenElement?: Element | null;
  webkitExitFullscreen?: () => void;
};
type FullscreenElement = HTMLElement & { webkitRequestFullscreen?: () => void };

export const FULLSCREEN_EVENTS = ['fullscreenchange', 'webkitfullscreenchange'] as const;

/** false for example in Safari on iPhone, which has no fullscreen mode for web pages. */
export function isFullscreenSupported(): boolean {
  const doc = document as FullscreenDocument;
  return Boolean(doc.fullscreenEnabled ?? doc.webkitFullscreenEnabled);
}

export function isFullscreen(): boolean {
  const doc = document as FullscreenDocument;
  return Boolean(doc.fullscreenElement ?? doc.webkitFullscreenElement);
}

/** Must be called from a click. Resolves to true only once the page really is in fullscreen. */
export async function enterFullscreen(): Promise<boolean> {
  if (isFullscreen()) return true;
  const root = document.documentElement as FullscreenElement;
  try {
    if (root.requestFullscreen) await root.requestFullscreen();
    else root.webkitRequestFullscreen?.();
  } catch {
    return false;
  }
  for (let i = 0; i < 20 && !isFullscreen(); i += 1) await new Promise((resolve) => window.setTimeout(resolve, 100));
  return isFullscreen();
}

export async function leaveFullscreen(): Promise<void> {
  if (!isFullscreen()) return;
  const doc = document as FullscreenDocument;
  try {
    if (doc.exitFullscreen) await doc.exitFullscreen();
    else doc.webkitExitFullscreen?.();
  } catch {
    // Already closed by the browser.
  }
}
