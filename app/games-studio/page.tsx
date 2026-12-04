"use client";

import RaystraEngineWorkbench from "@/components/RaystraEngineWorkbench";
import { RaystraFooter } from "@/components/RaystraShell";
import RaystraVisualShowcase from "@/components/RaystraVisualShowcase";

export default function GamesStudioPage() {
  return (
    <>
      <RaystraEngineWorkbench initialMode="chat" />
      <RaystraVisualShowcase compact />
      <RaystraFooter />
    </>
  );
}