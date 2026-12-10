import React, { createContext, useContext, useEffect, useMemo } from 'react';

export type HardwareDeviceType = 'mobile' | 'desktop';

export interface DeviceContextValue {
  isMobileDevice: boolean;
  isDesktopDevice: boolean;
  deviceType: HardwareDeviceType;
}

interface NavigatorWithUAData extends Navigator {
  userAgentData?: {
    mobile?: boolean;
  };
}

const MOBILE_UA_REGEX =
  /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i;

/**
 * Determines whether the user is on an actual mobile/handheld hardware device
 * using hardware & platform signals ONLY — NEVER window.innerWidth.
 * Resizing a desktop/laptop browser window will never change this value.
 */
export function detectIsMobileHardware(): boolean {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') {
    return false;
  }

  const nav = navigator as NavigatorWithUAData;

  // 1. Modern Chromium User-Agent Client Hints hardware mobile flag
  if (nav.userAgentData && typeof nav.userAgentData.mobile === 'boolean') {
    if (nav.userAgentData.mobile) {
      return true;
    }
  }

  // 2. Mobile OS User-Agent signature (iOS, Android, iPadOS, etc.)
  const ua = nav.userAgent || '';
  if (MOBILE_UA_REGEX.test(ua)) {
    return true;
  }

  // 3. Touch-screen handheld physical screen dimensions (physical screen, NOT browser viewport)
  const maxTouchPoints = typeof nav.maxTouchPoints === 'number' ? nav.maxTouchPoints : 0;
  const physicalMinDimension =
    typeof window.screen !== 'undefined'
      ? Math.min(window.screen.width, window.screen.height)
      : 1024;

  if (maxTouchPoints > 1 && physicalMinDimension < 768) {
    return true;
  }

  return false;
}

const INITIAL_IS_MOBILE = detectIsMobileHardware();

// Synchronously apply data-device attribute before first paint to prevent any flash
if (typeof document !== 'undefined' && document.documentElement) {
  document.documentElement.setAttribute(
    'data-device',
    INITIAL_IS_MOBILE ? 'mobile' : 'desktop'
  );
}

const DeviceContext = createContext<DeviceContextValue>({
  isMobileDevice: INITIAL_IS_MOBILE,
  isDesktopDevice: !INITIAL_IS_MOBILE,
  deviceType: INITIAL_IS_MOBILE ? 'mobile' : 'desktop',
});

export const DeviceProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  // Evaluated once from hardware signals — intentionally does NOT listen to window resize.
  const value = useMemo<DeviceContextValue>(() => {
    const isMobileDevice = detectIsMobileHardware();
    return {
      isMobileDevice,
      isDesktopDevice: !isMobileDevice,
      deviceType: isMobileDevice ? 'mobile' : 'desktop',
    };
  }, []);

  useEffect(() => {
    if (typeof document !== 'undefined' && document.documentElement) {
      document.documentElement.setAttribute('data-device', value.deviceType);
    }
  }, [value.deviceType]);

  return <DeviceContext.Provider value={value}>{children}</DeviceContext.Provider>;
};

export function useDeviceType(): DeviceContextValue {
  return useContext(DeviceContext);
}
