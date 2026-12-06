// The admin can be installed as an app on the phone (public/hea-admin.webmanifest).
// Only admin pages link the manifest, so the public site never offers to install.

let deferredPrompt = null;
const listeners = new Set();
const notify = () => listeners.forEach((listener) => listener());

export function isInstalledApp() {
  return window.matchMedia('(display-mode: standalone)').matches;
}

/** Runs before React starts, so the browser's install offer is not missed. */
export function setUpAdminApp() {
  const head = document.head;
  if (!head.querySelector('link[rel="manifest"]')) {
    const manifest = document.createElement('link');
    manifest.rel = 'manifest';
    manifest.href = '/hea-admin.webmanifest';
    head.append(manifest);
  }
  if (!head.querySelector('meta[name="theme-color"]')) {
    const theme = document.createElement('meta');
    theme.name = 'theme-color';
    theme.content = '#111827';
    head.append(theme);
  }

  window.addEventListener('beforeinstallprompt', (event) => {
    // Keeps the offer for the "Instalar app" button instead of a banner at a random moment.
    event.preventDefault();
    deferredPrompt = event;
    notify();
  });
  window.addEventListener('appinstalled', () => {
    deferredPrompt = null;
    notify();
  });
}

export function canInstall() {
  return Boolean(deferredPrompt) && !isInstalledApp();
}

export async function installApp() {
  if (!deferredPrompt) return;
  const prompt = deferredPrompt;
  deferredPrompt = null;
  notify();
  await prompt.prompt();
}

export function onInstallChange(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}
