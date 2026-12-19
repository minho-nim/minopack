import decode from "jsqr";
self.onmessage = ({ data }) => {
  const { pixels, width, height } = data;
  try {
    self.postMessage({ result: decode(pixels, width, height)?.data });
  } catch {
    self.postMessage({ error: "QR 사진을 읽을 수 없어요." });
  }
};
