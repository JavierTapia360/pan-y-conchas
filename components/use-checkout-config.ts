'use client';
import { useEffect, useState } from 'react';
export function useCheckoutConfig() {
  const [config, setConfig] = useState<{
    ready: boolean;
    mode: 'test' | 'live' | null;
  } | null>(null);
  useEffect(() => {
    const controller = new AbortController();
    void fetch('/.netlify/functions/checkout-config', {
      signal: controller.signal,
    })
      .then(async (response) => {
        if (!response.ok) return;
        const value = (await response.json()) as Record<string, unknown> | null;
        if (
          value &&
          typeof value.ready === 'boolean' &&
          (value.mode === 'test' ||
            value.mode === 'live' ||
            value.mode === null)
        )
          setConfig({ ready: value.ready, mode: value.mode });
      })
      .catch(() => {
        /* The checkout request remains the source of truth. */
      });
    return () => controller.abort();
  }, []);
  return config;
}
