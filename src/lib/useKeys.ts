"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { KEY_HEADER, PROVIDERS, PROVIDER_INFO, type Keys, type Provider } from "./provider-meta";

type Status = "idle" | "checking" | "ok" | "bad";
const KEYS_LS = "tokenomics-keys";
const MODELS_LS = "tokenomics-models";

/** BYOK for Groq, OpenAI and Anthropic. Keys live in this browser's localStorage only. */
export function useKeys() {
  const [keys, setKeys] = useState<Keys>({});
  const [live, setLive] = useState<Partial<Record<Provider, string[]>>>({});
  const [status, setStatus] = useState<Record<Provider, Status>>({ groq: "idle", openai: "idle", anthropic: "idle" });
  const [errors, setErrors] = useState<Partial<Record<Provider, string>>>({});
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const stored: Keys = JSON.parse(localStorage.getItem(KEYS_LS) ?? "{}");
    const legacy = localStorage.getItem("groq-key"); // from earlier versions of the app
    if (legacy && !stored.groq) stored.groq = legacy;
    /* eslint-disable react-hooks/set-state-in-effect -- one-time restore from localStorage */
    setKeys(stored);
    setLive(JSON.parse(localStorage.getItem(MODELS_LS) ?? "{}"));
    setReady(true);
    /* eslint-enable react-hooks/set-state-in-effect */
  }, []);

  const setKey = useCallback((p: Provider, v: string) => {
    setKeys((prev) => {
      const next = { ...prev, [p]: v.trim() || undefined };
      localStorage.setItem(KEYS_LS, JSON.stringify(next));
      return next;
    });
    setStatus((s) => ({ ...s, [p]: "idle" }));
  }, []);

  const headers = useMemo(() => {
    const h: Record<string, string> = {};
    for (const p of PROVIDERS) if (keys[p]) h[KEY_HEADER[p]] = keys[p]!;
    return h;
  }, [keys]);

  const test = useCallback(
    async (p: Provider) => {
      setStatus((s) => ({ ...s, [p]: "checking" }));
      const res = await fetch(`/api/models?provider=${p}`, { headers: { [KEY_HEADER[p]]: keys[p] ?? "" } });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setStatus((s) => ({ ...s, [p]: "bad" }));
        setErrors((e) => ({ ...e, [p]: data.error ?? `Rejected (${res.status})` }));
        return;
      }
      setStatus((s) => ({ ...s, [p]: "ok" }));
      setErrors((e) => ({ ...e, [p]: undefined }));
      setLive((prev) => {
        const next = { ...prev, [p]: data.models as string[] };
        localStorage.setItem(MODELS_LS, JSON.stringify(next));
        return next;
      });
    },
    [keys]
  );

  /** "provider:model" options for every provider that has a key. */
  const specs = useMemo(
    () =>
      PROVIDERS.filter((p) => keys[p]).map((p) => ({
        provider: p,
        models: (live[p]?.length ? live[p]! : PROVIDER_INFO[p].defaults).map((m) => `${p}:${m}`),
      })),
    [keys, live]
  );

  const connected = PROVIDERS.filter((p) => keys[p]);
  return { keys, setKey, headers, test, status, errors, specs, connected, ready, live };
}

/** Pick sensible default small/strong models for whichever providers are connected. */
export function defaultSpecs(connected: Provider[]): { small: string; strong: string } {
  const p = connected[0] ?? "groq";
  return { small: `${p}:${PROVIDER_INFO[p].small}`, strong: `${p}:${PROVIDER_INFO[p].strong}` };
}
