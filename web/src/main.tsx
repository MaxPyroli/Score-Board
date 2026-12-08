import "./channel"; // en premier : sépare le stockage de la bêta
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import App from "./App";
import "./styles.css";
import { installPressEngine } from "./pressEngine";

installPressEngine(); // animation d'enfoncement visible sur tous les boutons (voir pressEngine.ts)

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);

// L'appli est affichée : on retire l'écran de chargement de index.html (après deux images, pour ne pas montrer un écran vide).
const splash = document.getElementById("splash");
if (splash) {
  requestAnimationFrame(() => requestAnimationFrame(() => {
    splash.classList.add("out");
    window.setTimeout(() => splash.remove(), 300);
  }));
}
