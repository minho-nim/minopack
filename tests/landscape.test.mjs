import test from 'node:test';
import assert from 'node:assert/strict';
import {planes, landscape, portrait} from '../src/landscape.mjs';

for (const [layout, masks] of Object.entries({landscape, portrait})) {
  test(layout + ' covers the painting with overlapping contours', () => {
    assert.deepEqual(planes, ['sky','ridge','city','water','near']);
    let previous;
    for (const name of planes) {
      const points = masks[name].slice(8,-1).split(',').map(pair => pair.split(' ').map(parseFloat));
      assert.ok(points.flat().every(n => n >= 0 && n <= 100));
      const atRight = points.findIndex(([x]) => x === 100);
      const top = points.slice(0,atRight+1);
      const bottom = points.slice(atRight+1).reverse();
      if (!previous) assert.deepEqual(top, [[0,0],[100,0]]);
      else {
        assert.equal(top.length,previous.length);
        top.forEach(([x,y], i) => {
          assert.equal(previous[i][0],x);
          assert.ok(previous[i][1] > y);
        });
      }
      previous = bottom;
    }
    assert.deepEqual(previous, [[0,100],[100,100]]);
  });
}
