import { useLocation, useNavigate } from "@tanstack/react-router";
import { useGT } from "gt-react";
import { ClockIcon } from "lucide-react";

import { useHiddenNavigationEntries } from "../../hooks/useHiddenNavigationEntries";
import { useIssuesSupported, usePullRequestsSupported } from "../../state/environments";
import { readIssueListPreferences } from "../issue/issueListPreferences";
import { IssueGlyph } from "../issue/issuePresentation";
import { PullRequestGlyph } from "../pullRequest/pullRequestIcons";
import { readPullRequestListPreferences } from "../pullRequest/pullRequestListPreferences";
import { SidebarMenuButton, useSidebarMobile } from "../ui/sidebar";

/** The app's other pages, listed under New and Search. */
export function SidebarNavigationRows() {
  const gt = useGT();
  const navigate = useNavigate();
  const pathname = useLocation({ select: (location) => location.pathname });
  const pullRequestsSupported = usePullRequestsSupported();
  const issuesSupported = useIssuesSupported();
  const [hiddenEntries] = useHiddenNavigationEntries();
  const { isMobile, setOpenMobile } = useSidebarMobile();
  const closeMobileSidebar = () => {
    if (isMobile) setOpenMobile(false);
  };
  return (
    <>
      {pullRequestsSupported && !hiddenEntries.includes("pullRequests") ? (
        <SidebarMenuButton
          isActive={pathname === "/pull-requests"}
          onClick={() => {
            closeMobileSidebar();
            void navigate({ to: "/pull-requests", search: readPullRequestListPreferences() });
          }}
        >
          <PullRequestGlyph.pullRequest />
          <span>{gt`Pull requests`}</span>
        </SidebarMenuButton>
      ) : null}
      {issuesSupported && !hiddenEntries.includes("issues") ? (
        <SidebarMenuButton
          isActive={pathname === "/issues"}
          onClick={() => {
            closeMobileSidebar();
            void navigate({ to: "/issues", search: readIssueListPreferences() });
          }}
        >
          <IssueGlyph.issue />
          <span>{gt({ context: "sidebar link to the list of issues" })`Issues`}</span>
        </SidebarMenuButton>
      ) : null}
      <SidebarMenuButton
        onClick={() => {
          closeMobileSidebar();
          void navigate({ to: "/settings/scheduled-tasks" });
        }}
      >
        <ClockIcon />
        <span>{gt({ context: "sidebar link to scheduled tasks" })`Scheduled`}</span>
      </SidebarMenuButton>
    </>
  );
}
