import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "./index.css";
import Root from "./App.jsx";
import { followSystem } from "./lib/still.js";
import { I18nProvider } from "./i18n/I18nProvider.jsx";
import { EditionProvider, chosenEdition } from "./components/EditionProvider.jsx";
import { fetchClothes, isReady } from "./components/wardrobe.js";

followSystem();

const show = () =>
  createRoot(document.getElementById("root")).render(
    <StrictMode>
      <I18nProvider>
        <EditionProvider>
          <Root />
        </EditionProvider>
      </I18nProvider>
    </StrictMode>,
  );

// (the first thing to be seen should be the edition that has been chosen, not another one that changes at once)
const edition = chosenEdition();
if (isReady(edition)) show();
else fetchClothes(edition).then(show);
