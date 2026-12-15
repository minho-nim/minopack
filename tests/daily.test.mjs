import test from "node:test";
import assert from "node:assert/strict";
import {summarize} from "../src/daily.mjs";
const day="2026-12-15";
test("records from the selected day exclude built-in examples",()=>{
  const log={id:"user",consumedDate:day,calories:300.2};
  assert.deepEqual(summarize("nutrifit",[log,{...log,id:"log-today-1"},{...log,consumedDate:"2026-12-14"}],day),{count:1,total:300});
  const item={id:"a",purchasePrice:7500,purchaseDate:day};
  assert.deepEqual(summarize("valumin",[item,{...item,id:"sample-item-phone"}],day),{count:1,total:7500});
  assert.equal(summarize("valumin",[],day),null);
  assert.throws(()=>summarize("valumin",[{...item,purchasePrice:"0"}],day));
});
test("completed workouts by Seoul start date",()=>{
  const session={id:"s",startTime:"2026-12-14T15:00:00.000Z",endTime:"2026-12-14T15:23:00.000Z",isCompleted:true};
  assert.deepEqual(summarize("musclemap",[session,{...session,isCompleted:false},{...session,startTime:"2026-12-14T14:59:59.000Z"}],day),{count:1,total:23});
});
