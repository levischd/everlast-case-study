"use client";

import { createContext, useContext, useState } from "react";
import type React from "react";

import type { Id } from "@/convex/_generated/dataModel";

export interface OpenViewerArgs {
  chunkId?: Id<"source_chunks">;
  citationLabel?: string;
  sourceId: Id<"sources">;
}

interface SourceViewerState {
  chunkId?: Id<"source_chunks">;
  citationLabel?: string;
  open: boolean;
  sourceId?: Id<"sources">;
}

interface SourceViewerContextValue {
  closeViewer: () => void;
  openViewer: (args: OpenViewerArgs) => void;
  state: SourceViewerState;
}

const SourceViewerContext = createContext<SourceViewerContextValue | null>(
  null
);

export function SourceViewerProvider({
  children,
}: {
  children: React.ReactNode;
}): React.ReactElement {
  const [state, setState] = useState<SourceViewerState>({ open: false });

  function openViewer(args: OpenViewerArgs) {
    setState({
      chunkId: args.chunkId,
      citationLabel: args.citationLabel,
      open: true,
      sourceId: args.sourceId,
    });
  }

  function closeViewer() {
    setState({ open: false });
  }

  const value = {
    closeViewer,
    openViewer,
    state,
  };

  return (
    <SourceViewerContext.Provider value={value}>
      {children}
    </SourceViewerContext.Provider>
  );
}

export function useSourceViewer(): SourceViewerContextValue {
  const context = useContext(SourceViewerContext);

  if (context === null) {
    throw new Error("useSourceViewer must be used within SourceViewerProvider");
  }

  return context;
}
