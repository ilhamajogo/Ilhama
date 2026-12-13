'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),{steer}=require('./local-steering');
function collision(blocked){const free=p=>Math.abs(p.x)<=8&&Math.abs(p.y)<=8&&!blocked.has(p.x+','+p.y);return (a,b)=>{const dx=b.x-a.x,dy=b.y-a.y;return Math.max(Math.abs(dx),Math.abs(dy))===1&&free(b)&&(!dx||!dy||(free({x:a.x+dx,y:a.y})&&free({x:a.x,y:a.y+dy})));};}
test('unobstructed joystick keeps all eight requested directions',()=>{const can=collision(new Set());for(const [dir,x,y] of [['up',0,-1],['upRight',1,-1],['right',1,0],['downRight',1,1],['down',0,1],['downLeft',-1,1],['left',-1,0],['upLeft',-1,-1]])assert.deepEqual(steer({x:0,y:0},dir,can),{x,y});});
test('walks around a blocked tile without cutting corners and resumes forward',()=>{const can=collision(new Set(['1,0']));let p={x:0,y:0};for(let i=0;i<5;i++){const q=steer(p,'right',can);assert.ok(q&&can(p,q));assert.ok(q.x>=p.x);p=q;}assert.ok(p.x>=3);});
test('a wall with no nearby forward exit does not cause lateral wandering',()=>{const can=collision(new Set(Array.from({length:17},(_,i)=>'1,'+(i-8))));assert.equal(steer({x:0,y:0},'right',can),null);});
test('blocked diagonal slides into a legal forward cardinal tile',()=>{const can=collision(new Set(['1,1'])),p={x:0,y:0},q=steer(p,'downRight',can);assert.ok(q&&can(p,q)&&q.x+q.y>0);});
