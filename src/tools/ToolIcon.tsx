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
export function ToolIcon({ name }: { name: string }) {
  const Icon = icons[name as keyof typeof icons];
  return (
    <span style={{ background: "var(--app-color)", color: "white" }}>
      <Icon aria-hidden="true" />
    </span>
  );
}
