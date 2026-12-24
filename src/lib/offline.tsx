import { useCallback, useEffect, useState } from "react";

type InstallPrompt = Event & { prompt(): Promise<void> };
let offer: InstallPrompt | null = null;
if (typeof window !== "undefined") {
  window.addEventListener("beforeinstallprompt", (event) => { event.preventDefault(); offer = event as InstallPrompt; });
}

const installLabel = "Open on HTTPS or localhost to save offline.";
const savedLabel = "Saved offline · Pages & stickers. Model downloads need internet.";

export function useOffline() {
  const [label, setLabel] = useState(installLabel);
  const [installVisible, setInstallVisible] = useState(false);
  const [helpVisible, setHelpVisible] = useState(false);
  const [updateReady, setUpdateReady] = useState(false);

  useEffect(() => {
    const standalone = matchMedia("(display-mode: standalone)").matches || (navigator as Navigator & { standalone?: boolean }).standalone === true;
    setInstallVisible(!standalone);
    const installed = () => setInstallVisible(false);
    window.addEventListener("appinstalled", installed);

    if (!("serviceWorker" in navigator) || location.protocol === "file:" || !window.isSecureContext || window.top !== window) {
      return () => window.removeEventListener("appinstalled", installed);
    }
    if (!import.meta.env.PROD) return () => window.removeEventListener("appinstalled", installed);

    setLabel("Saving PALWARE for offline use…");
    // A new version takes control in the background; offer a reload rather than forcing one mid-chat.
    let controlled = !!navigator.serviceWorker.controller;
    const onControl = () => {
      if (!controlled) { controlled = true; return; }
      setUpdateReady(true);
    };
    navigator.serviceWorker.addEventListener("controllerchange", onControl);
    let timer: number | undefined;
    navigator.serviceWorker.register("./sw.js", { scope: "./" }).then((reg) => {
      const check = () => { if (document.visibilityState === "visible") reg.update().catch(() => {}); };
      document.addEventListener("visibilitychange", check);
      timer = window.setInterval(check, 60 * 60 * 1000);
      if (reg.installing) reg.installing.addEventListener("statechange", (event) => {
        if ((event.target as ServiceWorker).state === "redundant" && !reg.active) setLabel("Offline save failed. Reconnect and reload.");
      });
      return navigator.serviceWorker.ready.then(() => setLabel(savedLabel));
    }).catch(() => setLabel("Offline saving unavailable here. Open the site in a browser over HTTPS or localhost."));

    return () => {
      window.removeEventListener("appinstalled", installed);
      navigator.serviceWorker.removeEventListener("controllerchange", onControl);
      if (timer) clearInterval(timer);
    };
  }, []);

  const install = useCallback(async () => {
    if (offer) { await offer.prompt(); offer = null; }
    else setHelpVisible(true);
  }, []);

  return { label, installVisible, helpVisible, install, updateReady, reload: () => location.reload() };
}

export function UpdateReadyButton() {
  const { updateReady, reload } = useOffline();
  if (!updateReady) return null;
  return <button className="update-ready" onClick={reload}>Update ready · Reload</button>;
}
