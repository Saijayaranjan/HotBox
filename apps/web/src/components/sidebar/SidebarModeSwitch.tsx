import { useLocation, useNavigate } from "@tanstack/react-router";
import { useGT } from "gt-react";
import { CodeXmlIcon, MessagesSquareIcon } from "lucide-react";

import { wipePage } from "../../lib/pixelShow";
import { ASSISTANT_PATH } from "../assistant/assistants";
import { ToggleGroup, ToggleGroupItem } from "../ui/toggle-group";
import { useNavigateToMainApp } from "./mainAppLocation";

/** Switches between the default chat assistant and the coding threads. */
export function SidebarModeSwitch() {
  const gt = useGT();
  const navigate = useNavigate();
  const navigateToMainApp = useNavigateToMainApp();
  const chatting = useLocation({ select: (location) => location.pathname === ASSISTANT_PATH });
  return (
    <ToggleGroup
      data-sidebar-mode-switch
      className="shrink-0 [-webkit-app-region:no-drag]"
      aria-label={gt`Chat or code`}
      value={[chatting ? "chat" : "code"]}
      onValueChange={([mode]) => {
        if (mode) wipePage(window, mode === "chat" ? "left" : "right");
        if (mode === "chat") void navigate({ to: ASSISTANT_PATH });
        else if (mode === "code") void navigateToMainApp();
      }}
    >
      <ToggleGroupItem
        value="chat"
        aria-label={gt({ context: "mode, talk to an assistant" })`Chat`}
      >
        <MessagesSquareIcon aria-hidden />
      </ToggleGroupItem>
      <ToggleGroupItem value="code" aria-label={gt({ context: "mode, coding threads" })`Code`}>
        <CodeXmlIcon aria-hidden />
      </ToggleGroupItem>
    </ToggleGroup>
  );
}
