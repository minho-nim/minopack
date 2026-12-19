// 글자 수 세기 사이트(사람인·잡코리아 등)와 같은 기준으로 센다.
// 한글 2바이트: 한글·한자 등 ASCII 밖 글자 2, 그 밖 1, 줄바꿈 2(CRLF) — 입사 지원서 바이트 제한용.
// UTF-8: 실제 파일 크기 기준.
export function countText(text) {
  let chars = 0, compact = 0, euckr = 0, utf8 = 0;
  for (const ch of text) {
    chars++;
    const code = ch.codePointAt(0);
    if (!/\s/.test(ch)) compact++;
    euckr += ch === "\n" ? 2 : code > 127 ? 2 : 1;
    utf8 += code < 0x80 ? 1 : code < 0x800 ? 2 : code < 0x10000 ? 3 : 4;
  }
  const words = text.trim() ? text.trim().split(/\s+/).length : 0;
  const lines = text ? text.split("\n").length : 0;
  return { chars, compact, euckr, utf8, words, lines };
}

// 와이파이 QR (ZXing 형식). 휴대폰 카메라로 찍으면 바로 연결을 제안한다.
const escape = (v) => String(v).replace(/([\\;,:"])/g, "\\$1");
export function wifiText({ name, password = "", security = "WPA", hidden = false }) {
  if (!String(name ?? "").trim()) return "";
  const type = security === "nopass" || !password ? "nopass" : security;
  return "WIFI:T:" + type + ";S:" + escape(name) + ";" +
    (type === "nopass" ? "" : "P:" + escape(password) + ";") +
    (hidden ? "H:true;" : "") + ";";
}
