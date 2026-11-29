import { Navigate, Route, Routes } from "react-router-dom";
import { useServerEvents } from "../api/serverEvents";
import { BoardPage } from "../features/board/BoardPage";
import { useNextQuestionRedirect } from "../features/board/useNextQuestionRedirect";
import { ChatPage } from "../features/chat/ChatPage";
import { MessageDock } from "../features/dock/MessageDock";
import { HeaderBar } from "../features/header/HeaderBar";
import { HomePage } from "../features/home/HomePage";
import { ModsLayout } from "../features/home/ModsLayout";
import { OverviewPage } from "../features/overview/OverviewPage";
import { NoticeLine } from "./NoticeLine";

export function App(): JSX.Element {
  useServerEvents();
  useNextQuestionRedirect();
  return (
    <>
      <HeaderBar />
      <main id="app" className="page">
        <Routes>
          <Route element={<ModsLayout />}>
            <Route path="/section/mods" element={<HomePage />} />
            <Route path="/board/:mod/:id" element={<BoardPage />} />
          </Route>
          <Route path="/section/tasks" element={<OverviewPage />} />
          <Route path="/section/chat" element={<ChatPage />} />
          <Route path="*" element={<Navigate to="/section/mods" replace />} />
        </Routes>
      </main>
      <NoticeLine />
      <MessageDock />
    </>
  );
}
