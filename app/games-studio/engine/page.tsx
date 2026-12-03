import RaystraEngineWorkbench from "@/components/RaystraEngineWorkbench";
import { RaystraFooter } from "@/components/RaystraShell";

export default function RaystraEnginePage() {
  return (
    <>
      <RaystraEngineWorkbench initialMode="studio" />
      <RaystraFooter />
    </>
  );
}