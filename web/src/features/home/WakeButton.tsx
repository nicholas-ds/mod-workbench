import { useMutation } from "@tanstack/react-query";
import { sendJson } from "../../api/http";
import { useNoticeStore } from "../../app/notice";

export function WakeButton(): JSX.Element {
  const showFlash = useNoticeStore((state) => state.showFlash);
  const wake = useMutation({
    mutationFn: () => sendJson<{ woken: readonly string[] }>("POST", "/api/wake"),
    onSuccess: (body) => showFlash(`Woke ${body.woken.length} orchestrators.`, "ok"),
    onError: (error) => showFlash(`Wake failed: ${error.message}`, "failed"),
  });
  return (
    <button className="clay-button wake-button" type="button" disabled={wake.isPending} onClick={() => wake.mutate()}>Wake all</button>
  );
}
