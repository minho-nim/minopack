import test from "node:test";
import assert from "node:assert/strict";
import { countText, wifiText } from "../src/tools/textCount.mjs";
test("공백 포함·제외, 바이트, 단어, 줄", () => {
  const c = countText("가나 ab\n다");
  assert.equal(c.chars, 7);
  assert.equal(c.compact, 5);
  assert.equal(c.euckr, 2 + 2 + 1 + 1 + 1 + 2 + 2);
  assert.equal(c.utf8, 3 + 3 + 1 + 1 + 1 + 1 + 3);
  assert.equal(c.words, 3);
  assert.equal(c.lines, 2);
  assert.deepEqual(countText(""), { chars: 0, compact: 0, euckr: 0, utf8: 0, words: 0, lines: 0 });
});
test("와이파이 QR 문자열과 특수문자", () => {
  assert.equal(wifiText({ name: "우리집", password: "a;b:c" }), "WIFI:T:WPA;S:우리집;P:a\\;b\\:c;;");
  assert.equal(wifiText({ name: "cafe", password: "" }), "WIFI:T:nopass;S:cafe;;");
  assert.equal(wifiText({ name: "x", password: "p", security: "WEP", hidden: true }), "WIFI:T:WEP;S:x;P:p;H:true;;");
  assert.equal(wifiText({ name: " " }), "");
});
