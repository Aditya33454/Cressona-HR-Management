// Creates the browser React root and mounts the full application.
// The router and RecordsProvider wrap all pages so they share navigation and HR data.
import React from "react";
import ReactDOM from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import App from "./App.jsx";
import { RecordsProvider } from "./state/RecordsContext.jsx";
import "./styles/main.scss";

ReactDOM.createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    <BrowserRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
      <RecordsProvider>
        <App />
      </RecordsProvider>
    </BrowserRouter>
  </React.StrictMode>,
);
