import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { HashRouter } from "react-router-dom";
import { App } from "./app/App";
import "../tokens.css";
import "../clay.css";
import "../scrollbar.css";
import "../layout.css";
import "../bezel.css";
import "../dock.css";
import "../chat.css";
import "../working.css";
import "../versions.css";
import "../handoff.css";
import "../loop_pill.css";
import "../look_menu.css";
import "../markdown.css";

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
