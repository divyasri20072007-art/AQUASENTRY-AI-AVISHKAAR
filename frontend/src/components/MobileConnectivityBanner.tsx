import React, { useEffect, useState } from 'react';
import { WifiOff, Wifi } from 'lucide-react';
import { checkOnlineStatus, subscribeConnectivity } from '../services/nativeMobile';
import { usePortal } from '../hooks/usePortalContext';

/**
 * Clear, honest connectivity banner for mobile & web.
 * Explicitly warns users that cached app screens do NOT show live water data.
 */
export const MobileConnectivityBanner: React.FC = () => {
  const { language } = usePortal();
  const [online, setOnline] = useState(true);
  const [justReconnected, setJustReconnected] = useState(false);

  useEffect(() => {
    checkOnlineStatus().then(setOnline);
    const unsub = subscribeConnectivity((next) => {
      setOnline((prev) => {
        if (!prev && next) {
          setJustReconnected(true);
          window.setTimeout(() => setJustReconnected(false), 3500);
        }
        return next;
      });
    });
    return unsub;
  }, []);

  if (online && !justReconnected) return null;

  const isTe = language === 'te';

  if (!online) {
    return (
      <div
        role="alert"
        className="bg-amber-600 text-white px-4 py-2 text-xs font-semibold flex items-center justify-center gap-2 text-center z-50"
      >
        <WifiOff className="h-3.5 w-3.5 shrink-0" />
        <span>
          {isTe
            ? 'మీరు ఆఫ్‌లైన్‌లో ఉన్నారు. లైవ్ నీటి డేటా అందుబాటులో ఉండదు. ఫిర్యాదులను డ్రాఫ్ట్‌గా సేవ్ చేయవచ్చు.'
            : 'You are offline. Cached screens are NOT live water data. You can still save complaint drafts locally.'}
        </span>
      </div>
    );
  }

  return (
    <div
      role="status"
      className="bg-emerald-600 text-white px-4 py-1.5 text-xs font-semibold flex items-center justify-center gap-2 text-center z-50"
    >
      <Wifi className="h-3.5 w-3.5 shrink-0" />
      <span>
        {isTe ? 'ఇంటర్నెట్ కనెక్షన్ తిరిగి వచ్చింది.' : 'Back online — live data connection restored.'}
      </span>
    </div>
  );
};
