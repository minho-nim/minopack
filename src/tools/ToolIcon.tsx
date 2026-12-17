import { apps } from "../data";
import {
  ScanText,
  FileArchive,
  Table2,
  Braces,
  ScanLine,
  FileStack,
  ImageDown,
  GalleryHorizontal,
  Pipette,
  Stamp,
  Images as Bundle,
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
  scan: ScanLine,
  zip: FileArchive,
  csv: Table2,
  json: Braces,
  "pdf-images": FileStack,
  "heic-jpg": ImageDown,
  batch: Bundle,
  stitch: GalleryHorizontal,
  colors: Pipette,
  watermark: Stamp,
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
export function ActionIcon({ name }: { name: string }) {
  const Icon = icons[name as keyof typeof icons] ?? Files;
  return <Icon size={17} aria-hidden="true" />;
}
export function ToolIcon({ name }: { name: string }) {
  const Icon = icons[name as keyof typeof icons];
  return (
    <span
      className="mp-symbol"
      style={{
        background: toolsByMode.get(name)?.color ?? "var(--app-color)",
        color: "white",
      }}
    >
      <Icon aria-hidden="true" />
    </span>
  );
}
