import test from 'node:test';
import assert from 'node:assert/strict';
import {cameraFor,routeTile,propAt} from '../server/map-preview.js';
import {readFileSync} from 'node:fs';
const layout=JSON.parse(readFileSync(new URL('../engine/runtime/world-layout.json',import.meta.url)));
test('camera follows player without leaving map bounds',()=>{
 const a=layout.hunts[0];
 for(const p of [{x:512,y:256},{x:535,y:279},{x:524,y:268}]){
  const c=cameraFor(a,p,640,480,2);
  assert.ok(c.left>=0&&c.top>=0&&c.lastX<=24&&c.lastY<=24);
  assert.ok((p.x-a.origin[0]+.5-c.left)*c.scale>=0&&(p.x-a.origin[0]+.5-c.left)*c.scale<=640);
 }
});
test('decorations preserve hunt route and city services',()=>{
 for(const a of [layout.city,...layout.hunts])for(let x=0;x<a.size[0];x++)for(let y=0;y<a.size[1];y++)if(routeTile(a,x,y))assert.equal(propAt(a,x,y),null);
 for(const [x,y] of Object.values(layout.city.services))assert.equal(propAt(layout.city,x,y),null);
 assert.equal(propAt(layout.hunts[0],8,8),propAt(layout.hunts[0],8,8));
});
