import test from "node:test";
import assert from "node:assert/strict";
import { pages, cleanText } from "../src/tools/pages.mjs";
test("쪽 범위와 순서, 중복과 잘못된 값", () => {
  assert.deepEqual(pages("4, 1-3, 1", 4), [3, 0, 1, 2]);
  for (const s of ["", "0", "2-1", "4-9", "1,", "x"])
    assert.throws(() => pages(s, 4));
});
test("줄바꿈을 보존하고 공백 정리 후 중복 제거", () => {
  assert.equal(cleanText(" a   b \na b\n\n다", true, true), "a b\n\n다");
});

import { bounds } from "../src/tools/pages.mjs";
test("인쇄 영역과 절대 참조, 범위 제한", () => {
  assert.deepEqual(bounds("$AA$3:AC6", 30, 15), {
    left: 27,
    top: 3,
    right: 29,
    bottom: 6,
  });
  assert.deepEqual(bounds("", 2, 3), { left: 1, top: 1, right: 2, bottom: 3 });
  for (const value of ["A0:C9", "A1:Z4", "C3:B2", "A2:B2000", "A1", "D2:E5"])
    assert.throws(() => bounds(value, 3, 5));
});

test("기호를 그대로 치환하고 빈 줄과 중복을 제거",()=>{
  assert.equal(cleanText("a.b\r\n \r\na.b\r\nc",true,true,{find:".",replacement:"$&",skipBlank:true}),"a$&b\nc");
});
