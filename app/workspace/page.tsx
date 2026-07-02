import type { Metadata } from "next";

import { WorkspaceHome } from "@/components/workspace/workspace-home";
import { requireWorkspaceAuthToken } from "@/lib/auth/workspace";

export const metadata: Metadata = {
  title: "Notebooks",
};

export default async function WorkspacePage() {
  await requireWorkspaceAuthToken();

  return <WorkspaceHome />;
}
