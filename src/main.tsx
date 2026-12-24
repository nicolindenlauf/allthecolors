import { tare } from "@nico.lindenlauf/tare";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { App } from "./App.tsx";
import { startLibrary } from "./library/store.ts";
import { Failed } from "./ui/failed.tsx";
import { Tips } from "./ui/tip.tsx";
import "./index.css";

// What the browser keeps of the app (library/store.ts, sheet/settings.ts), declared as its modules
// load; then the keys of what the library has added, which only what it keeps can tell.
tare.start({ namespace: "allthecolors" });
startLibrary();

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <Failed>
      <App />
    </Failed>
    <Tips />
  </StrictMode>,
);
