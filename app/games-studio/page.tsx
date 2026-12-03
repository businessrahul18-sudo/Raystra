"use client";

import RaystraEngineWorkbench from "@/components/RaystraEngineWorkbench";
import { RaystraFooter } from "@/components/RaystraShell";

export default function GamesStudioPage() {
  return (
    <>
      <RaystraEngineWorkbench initialMode="chat" />
      <RaystraFooter />
    </>
  );
}