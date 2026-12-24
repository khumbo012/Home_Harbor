
  import { createRoot } from "react-dom/client";
  import { Capacitor } from "@capacitor/core";
  import { InformationPage } from "./app/components/account-pages";
  import App from "./app/App.tsx";
  import { AppRecovery, ConnectionNotice } from "./app/components/AppRecovery";
  import "./styles/index.css";

  const route = location.pathname.replace(/\/$/, "");
  createRoot(document.getElementById("root")!).render(<AppRecovery><ConnectionNotice />{route === "/privacy" || route === "/support" ? <InformationPage kind={route === "/privacy" ? "privacy" : "support"} /> : <App />}</AppRecovery>);

  if (!Capacitor.isNativePlatform() && "serviceWorker" in navigator && import.meta.env.PROD) {
    window.addEventListener("load", () => {
      navigator.serviceWorker.register("/sw.js").catch(() => {
        // The app still works without offline caching.
      });
    });
  }
  
