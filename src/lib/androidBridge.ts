export interface FloatingStateDetail {
  active: boolean;
  permitted: boolean;
}

interface NiboAndroidHost {
  isAndroidHost: () => boolean;
  getAppVersion: () => string;
  isOverlayPermitted: () => boolean;
  isFloatingActive: () => boolean;
  enableFloatingNibo: () => void;
  disableFloatingNibo: () => void;
  openAppSettings: () => void;
  retryLoad: () => void;
  openAccessibilitySettings: () => void;
  runDeviceCommand: (command: string) => boolean;
  isDeviceControlEnabled: () => boolean;
}

declare global {
  interface Window {
    NiboAndroid?: NiboAndroidHost;
  }
}

function getBridge(): NiboAndroidHost | null {
  if (typeof window === 'undefined') return null;
  return window.NiboAndroid ?? null;
}

export function isAndroidApp(): boolean {
  const bridge = getBridge();
  if (!bridge) return false;
  try {
    return Boolean(bridge.isAndroidHost());
  } catch {
    return false;
  }
}

export function getNativeAppVersion(): string | null {
  const bridge = getBridge();
  if (!bridge) return null;
  try {
    return bridge.getAppVersion();
  } catch {
    return null;
  }
}

export function getFloatingState(): FloatingStateDetail {
  const bridge = getBridge();
  if (!bridge) return { active: false, permitted: false };
  try {
    return {
      active: Boolean(bridge.isFloatingActive()),
      permitted: Boolean(bridge.isOverlayPermitted()),
    };
  } catch {
    return { active: false, permitted: false };
  }
}

export function enableFloatingNibo(): void {
  getBridge()?.enableFloatingNibo();
}

export function disableFloatingNibo(): void {
  getBridge()?.disableFloatingNibo();
}

export function openNativeAppSettings(): void {
  getBridge()?.openAppSettings();
}

export function openAccessibilitySettings(): void {
  getBridge()?.openAccessibilitySettings();
}

export function isNativeDeviceControlEnabled(): boolean {
  try {
    return Boolean(getBridge()?.isDeviceControlEnabled());
  } catch {
    return false;
  }
}

export function runNativeDeviceCommand(command: string): boolean {
  try {
    return Boolean(getBridge()?.runDeviceCommand(command));
  } catch {
    return false;
  }
}

export function subscribeFloatingState(
  handler: (detail: FloatingStateDetail) => void
): () => void {
  const listener = (event: Event) => {
    const custom = event as CustomEvent<FloatingStateDetail>;
    if (custom.detail) {
      handler({
        active: Boolean(custom.detail.active),
        permitted: Boolean(custom.detail.permitted),
      });
    }
  };
  window.addEventListener('nibo:floating-state', listener);
  return () => window.removeEventListener('nibo:floating-state', listener);
}

export function subscribeOpenVoice(handler: () => void): () => void {
  const listener = () => handler();
  window.addEventListener('nibo:open-voice', listener);
  return () => window.removeEventListener('nibo:open-voice', listener);
}
