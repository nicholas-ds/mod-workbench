import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { HashRouter } from "react-router-dom";
import { App } from "./app/App";
import "./styles/tokens.css";
import "./styles/clay.css";
import "./styles/scrollbar.css";
import "./styles/layout.css";
import "./styles/bezel.css";
import "./styles/dock.css";
import "./styles/chat.css";
import "./styles/working.css";
import "./styles/versions.css";
import "./styles/handoff.css";
import "./styles/loop_pill.css";
import "./styles/look_menu.css";
import "./styles/markdown.css";

const queryClient = new QueryClient({
  defaultOptions: { queries: { staleTime: 30_000, refetchOnWindowFocus: false, retry: 1 } },
});

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <HashRouter>
        <App />
      </HashRouter>
    </QueryClientProvider>
  </StrictMode>,
);
