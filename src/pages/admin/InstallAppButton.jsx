import { Download } from 'lucide-react';
import { useEffect, useState } from 'react';
import { canInstall, installApp, onInstallChange } from './installApp.js';

/** Shows "Instalar app" only while the browser offers it (Chrome on Android, and on computers). */
export function InstallAppButton() {
  const [available, setAvailable] = useState(canInstall);

  useEffect(() => onInstallChange(() => setAvailable(canInstall())), []);

  if (!available) return null;
  return (
    <button type="button" className="admin-button admin-install-button" onClick={installApp}>
      <Download size={18} aria-hidden="true" />
      Instalar app
    </button>
  );
}
