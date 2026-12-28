import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "./index.css";
import Root from "./App.jsx";
import { followSystem } from "./lib/still.js";
import { I18nProvider } from "./i18n/I18nProvider.jsx";
import { EditionProvider } from "./components/EditionProvider.jsx";

followSystem();

createRoot(document.getElementById("root")).render(
  <StrictMode>
    <I18nProvider>
      <EditionProvider>
        <Root />
      </EditionProvider>
    </I18nProvider>
  </StrictMode>,
);
