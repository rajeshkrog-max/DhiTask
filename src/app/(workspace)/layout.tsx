/**
 * Dark workspace group. Marketing stays on warm paper in `(marketing)`.
 */
import type { ReactNode } from "react";

export default function WorkspaceLayout({ children }: { children: ReactNode }) {
  return <div className="workspace min-h-screen">{children}</div>;
}
