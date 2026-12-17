// 저장 이름 기본값: 원본 이름 뒤에 한국어 꼬리말을 붙여요.
// 이전 꼬리말은 떼서 "사진-편집-편집"처럼 쌓이지 않게 해요.
const tails = /(-(mino|편집|합본|배경제거|글자|쪽별))+$/i;
export function stem(name: string) {
  return (
    name
      .replace(/\.[^.]*$/, "")
      .replace(tails, "")
      .replace(/[\\/:*?"<>|]/g, "_")
      .trim() || "파일"
  );
}
export const named = (name: string, tail: string, ext: string) =>
  stem(name) + (tail ? "-" + tail : "") + ext;
