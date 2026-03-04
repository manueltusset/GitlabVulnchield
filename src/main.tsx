import React from "react";
import ReactDOM from "react-dom/client";
import App from "./App";
import { initPlatform } from "@/lib/platform";
import "@/styles/globals.css";

async function bootstrap() {
  await initPlatform();

  ReactDOM.createRoot(document.getElementById("root")!).render(
    <React.StrictMode>
      <App />
    </React.StrictMode>,
  );
}

bootstrap();
