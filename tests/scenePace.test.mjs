import test from "node:test";
import assert from "node:assert/strict";
import {slowWindow} from "../src/scenePace.mjs";

test("scene budget needs sustained slow frames",()=>{
  assert.equal(slowWindow(Array(11).fill(70)),false);
  assert.equal(slowWindow([...Array(18).fill(16),200,500]),false);
  assert.equal(slowWindow(Array(20).fill(33.34)),false);
  assert.equal(slowWindow([...Array(12).fill(55),...Array(8).fill(16)]),true);
});
