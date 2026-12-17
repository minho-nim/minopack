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
  {
    path: "stitch",
    mode: "image",
    title: "이미지 이어붙이기",
    hint: "목록 순서대로 사진을 가로 또는 세로로 이어 PNG로 저장해요.",
  },
  {
    path: "colors",
    mode: "image",
    title: "색상 추출",
    hint: "원본 사진을 눌러 색상 코드를 확인하고 복사해요.",
  },
  {
    path: "watermark",
    mode: "image",
    title: "워터마크",
    hint: "여러 장에 같은 문구를 넣고 위치와 투명도를 조절해요.",
  },
];
export const shortcut = (hash: string) =>
  shortcuts.find((item) => hash === "#/tools/" + item.path);
