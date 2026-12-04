import RaystraSiliconLab from "@/components/RaystraSiliconLab";
import { RaystraFooter } from "@/components/RaystraShell";
import RaystraVisualShowcase from "@/components/RaystraVisualShowcase";

export default function SiliconLabPage() {
  return (<><RaystraSiliconLab /><RaystraVisualShowcase compact />
      <RaystraFooter /></>);
}