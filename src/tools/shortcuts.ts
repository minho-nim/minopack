export const shortcuts = [
  {
    path: "pdf-images",
    mode: "split",
    title: "PDF → 이미지",
    hint: "페이지를 PNG 또는 JPG로 변환해 ZIP으로 저장해요.",
  },
  {
    path: "heic-jpg",
    mode: "image",
    title: "HEIC → JPG",
    hint: "아이폰 사진을 JPG로 바꿔요. 여러 장을 한 번에 선택할 수 있어요.",
  },
  {
    path: "batch",
    mode: "image",
    title: "이미지 일괄 처리",
    hint: "여러 장의 크기와 저장 형식을 한 번에 바꾸고 ZIP으로 받아요.",
  },
];
export const shortcut = (hash: string) =>
  shortcuts.find((item) => hash === "#/tools/" + item.path);
