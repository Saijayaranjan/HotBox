import { useNavigate } from "@tanstack/react-router";
import { T, useGT, Var } from "gt-react";
import { ChevronDownIcon, CornerUpLeftIcon, ExternalLinkIcon, FileInputIcon } from "lucide-react";
import { useEffect, useRef, useState } from "react";

import { acquireDesktopTab, type AcquiredDesktopTab } from "../../browser/desktopTabLifetime";
import type { ElectronWebview } from "../../browser/HostedBrowserWebview";
import { usePreviewWebviewConfig } from "../../browser/previewWebviewConfigState";
import { useComposerDraftStore } from "../../composerDraftStore";
import { isElectron } from "../../env";
import { writeTextToClipboard } from "../../hooks/useCopyToClipboard";
import { ensureLocalApi } from "../../localApi";
import { useThreadShell, useThreadVisibleTurnItems } from "../../state/entities";
import { usePrimaryEnvironmentId } from "../../state/environments";
import { previewBridge } from "../preview/previewBridge";
import { getMainAppThreadTarget, useNavigateToMainApp } from "../sidebar/mainAppLocation";
import { Button } from "../ui/button";
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyTitle } from "../ui/empty";
import {
  Menu,
  MenuGroup,
  MenuGroupLabel,
  MenuItem,
  MenuPopup,
  MenuRadioGroup,
  MenuRadioItem,
  MenuSeparator,
  MenuTrigger,
} from "../ui/menu";
import { SidebarInset } from "../ui/sidebar";
import { toastManager } from "../ui/toast";
import { WorkspacePageHeader } from "../WorkspacePageHeader";
import { appendAssistantQuote, buildAssistantContext } from "./assistantContext";
import {
  ASSISTANT_PATH,
  ASSISTANTS,
  findAssistant,
  isAssistantPage,
  useDefaultAssistantId,
  type Assistant,
} from "./assistants";

// Leaving the page unmounts it, so coming back reopens the same conversation.
const lastPageByAssistant = new Map<string, string>();

const FOCUS_MESSAGE_BOX = `(() => {
  const box = [...document.querySelectorAll('#prompt-textarea, div[contenteditable="true"], textarea')]
    .find((element) => element.getClientRects().length > 0 && !element.readOnly);
  if (!box) return false;
  box.focus();
  return true;
})()`;

export function AssistantPage({ assistantId }: { readonly assistantId: string | undefined }) {
  const gt = useGT();
  const navigate = useNavigate();
  const navigateToMainApp = useNavigateToMainApp();
  const [defaultId, setDefaultId] = useDefaultAssistantId();
  const assistant = findAssistant(assistantId ?? defaultId);
  const webviewRef = useRef<ElectronWebview | null>(null);
  const [target] = useState(getMainAppThreadTarget);
  const threadRef = target?.kind === "server" ? target.threadRef : null;
  const threadTitle = useThreadShell(threadRef)?.title ?? null;
  const items = useThreadVisibleTurnItems(threadRef);

  const giveContext = async () => {
    const context = buildAssistantContext({ title: threadTitle ?? "", items });
    if (context === null) return;
    const webview = webviewRef.current;
    try {
      if (webview && (await webview.executeJavaScript(FOCUS_MESSAGE_BOX, true)) === true) {
        webview.focus();
        await webview.insertText(context);
        return;
      }
    } catch {
      // The page is still loading or has no message box; the clipboard works everywhere.
    }
    await writeTextToClipboard(context);
    toastManager.add({
      type: "info",
      title: gt`Context copied`,
      description: gt`Paste it into ${{ name: assistant.name }}.`,
    });
  };

  const sendSelectionToCode = async () => {
    const selection = await webviewRef.current
      ?.executeJavaScript("window.getSelection()?.toString() ?? ''")
      .catch(() => "");
    if (typeof selection !== "string" || !selection.trim() || target === null) {
      toastManager.add({
        type: "info",
        title: gt`Select some text first`,
        description: gt`Highlight the part of the chat you want in your thread.`,
      });
      return;
    }
    const draftTarget = target.kind === "server" ? target.threadRef : target.draftId;
    const store = useComposerDraftStore.getState();
    store.setPrompt(
      draftTarget,
      appendAssistantQuote(
        store.getComposerDraft(draftTarget)?.prompt ?? "",
        assistant.name,
        selection,
      ),
    );
    void navigateToMainApp();
  };

  return (
    <SidebarInset className="h-dvh min-h-0 overflow-hidden">
      <WorkspacePageHeader electron={isElectron} className="border-b">
        <Menu>
          <MenuTrigger
            render={<Button size="sm" variant="ghost" className="[-webkit-app-region:no-drag]" />}
          >
            {assistant.name}
            <ChevronDownIcon aria-hidden />
          </MenuTrigger>
          <MenuPopup align="start">
            <MenuGroup>
              <MenuGroupLabel>
                <T>Chat with</T>
              </MenuGroupLabel>
              <MenuRadioGroup
                value={assistant.id}
                onValueChange={(id: string) =>
                  void navigate({ to: ASSISTANT_PATH, search: { with: id }, replace: true })
                }
              >
                {ASSISTANTS.map((option) => (
                  <MenuRadioItem key={option.id} value={option.id}>
                    {option.id === defaultId ? gt`${{ name: option.name }} (default)` : option.name}
                  </MenuRadioItem>
                ))}
              </MenuRadioGroup>
            </MenuGroup>
            <MenuSeparator />
            <MenuItem
              disabled={assistant.id === defaultId}
              onClick={() => setDefaultId(assistant.id)}
            >
              <T>
                Make <Var>{assistant.name}</Var> the default
              </T>
            </MenuItem>
          </MenuPopup>
        </Menu>
        <div className="ms-auto flex items-center gap-1 [-webkit-app-region:no-drag]">
          <Button
            size="sm"
            variant="ghost"
            disabled={items.length === 0}
            onClick={() => void giveContext()}
          >
            <FileInputIcon aria-hidden />
            <T>Give thread context</T>
          </Button>
          {isElectron ? (
            <Button
              size="sm"
              variant="ghost"
              disabled={target === null}
              onClick={() => void sendSelectionToCode()}
            >
              <CornerUpLeftIcon aria-hidden />
              <T>Use selection in Code</T>
            </Button>
          ) : null}
        </div>
      </WorkspacePageHeader>
      {isElectron ? (
        <AssistantWebview key={assistant.id} assistant={assistant} webviewRef={webviewRef} />
      ) : (
        <Empty>
          <EmptyHeader>
            <EmptyTitle>{assistant.name}</EmptyTitle>
            <EmptyDescription>
              <T>Chats open inside the desktop app. In a browser, they open in a new tab.</T>
            </EmptyDescription>
          </EmptyHeader>
          <EmptyContent>
            <Button onClick={() => void ensureLocalApi().shell.openExternal(assistant.url)}>
              <ExternalLinkIcon aria-hidden />
              <T>
                Open <Var>{assistant.name}</Var>
              </T>
            </Button>
          </EmptyContent>
        </Empty>
      )}
    </SidebarInset>
  );
}

function AssistantWebview({
  assistant,
  webviewRef,
}: {
  readonly assistant: Assistant;
  readonly webviewRef: React.RefObject<ElectronWebview | null>;
}) {
  const environmentId = usePrimaryEnvironmentId();
  return environmentId === null ? null : (
    <AssistantWebviewHost
      environmentId={environmentId}
      assistant={assistant}
      webviewRef={webviewRef}
    />
  );
}

function AssistantWebviewHost({
  environmentId,
  assistant,
  webviewRef,
}: {
  readonly environmentId: NonNullable<ReturnType<typeof usePrimaryEnvironmentId>>;
  readonly assistant: Assistant;
  readonly webviewRef: React.RefObject<ElectronWebview | null>;
}) {
  const config = usePreviewWebviewConfig(environmentId);
  const [initialUrl] = useState(() => lastPageByAssistant.get(assistant.id) ?? assistant.url);
  const tabId = `assistant-${assistant.id}`;

  // oxlint-disable-next-line t3code/no-unreasoned-state-sync -- registers the webview with the desktop app, which sandboxes its sign-in popups
  useEffect(() => {
    const webview = webviewRef.current;
    const bridge = previewBridge;
    if (!webview || !config || !bridge) return;
    let disposed = false;
    const lease: AcquiredDesktopTab = acquireDesktopTab(tabId);
    const register = () => {
      void (async () => {
        try {
          await lease.ready;
          if (disposed) return;
          await bridge.registerWebview(tabId, webview.getWebContentsId());
          await bridge.setShown(tabId, true);
        } catch {}
      })();
    };
    const remember = (event: Event) => {
      const { url } = event as Event & { url?: string };
      if (url && isAssistantPage(assistant, url)) lastPageByAssistant.set(assistant.id, url);
    };
    webview.addEventListener("dom-ready", register);
    webview.addEventListener("did-navigate", remember);
    webview.addEventListener("did-navigate-in-page", remember);
    return () => {
      disposed = true;
      webview.removeEventListener("dom-ready", register);
      webview.removeEventListener("did-navigate", remember);
      webview.removeEventListener("did-navigate-in-page", remember);
      lease.release();
    };
  }, [assistant, config, tabId, webviewRef]);

  if (config === null) return null;
  return (
    <webview
      ref={(node: HTMLElement | null) => {
        webviewRef.current = node as ElectronWebview | null;
      }}
      // Electron needs allowpopups at attachment. React drops boolean values for unknown attributes.
      {...({ allowpopups: "true" } as unknown as { readonly allowpopups?: boolean })}
      src={initialUrl}
      partition={config.partition}
      webpreferences={config.webPreferences}
      {...(config.preloadUrl ? { preload: config.preloadUrl } : {})}
      className="flex min-h-0 w-full flex-1"
    />
  );
}
