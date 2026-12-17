import { apps } from "../data";
import {
  ScanText,
  Scissors,
  Images,
  FilePlus2,
  Files,
  FileImage,
  Sheet,
  QrCode,
  Text,
} from "lucide-react";
const icons = {
  ocr: ScanText,
  cutout: Scissors,
  image: Images,
  merge: FilePlus2,
  split: Files,
  photos: FileImage,
  "xlsx-to-pdf": Sheet,
  qr: QrCode,
  text: Text,
};
export const toolsByMode = new Map(
  apps.filter((a) => a.id.startsWith("tool-")).map((a) => [a.symbol!, a]),
);
export function ToolIcon({ name }: { name: string }) {
  const Icon = icons[name as keyof typeof icons];
  return (
    <span
      className="mp-symbol"
      style={{ background: toolsByMode.get(name)?.color, color: "white" }}
    >
      <Icon aria-hidden="true" />
    </span>
  );
}
