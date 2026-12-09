'use strict';
const G=require('./world');
function resolve(w,focus,now){if(!focus)return null;if(focus.kind==='animal'){return [...w.animals.values()].find(a=>a.id===focus.id&&a.ready<=now)||null;}if(focus.kind==='tree'){const t=w.trees.get(focus.id);return t&&t.ready<=now?t:null;}return null;}
function setMode(p,value){if(value!=='manual'&&value!=='auto')return false;p.focusMode=value;return true;}
function clear(p){if(p.approach)p.route=[];p.approach=null;p.focus=null;}
function stop(p){clear(p);p.route=[];p.target=null;}
function stopApproach(p){if(p.approach)p.route=[];p.approach=null;}
function routeTo(w,p,a){if(G.dist(p,a)<=1)return [];return [[1,0],[-1,0],[0,1],[0,-1]].map(([dx,dy])=>G.path(w,p,{x:a.x+dx,y:a.y+dy})).filter(r=>r.length).sort((a,b)=>a.length-b.length)[0]||[];}
function approach(w,p,now=Date.now(),queued=false){const a=current(w,p,now);if(!a)return false;if(G.dist(p,a)<=1)return true;const route=routeTo(w,p,a);if(!route.length){stopApproach(p);return false;}p.target=null;p.route=route;p.approach={x:a.x,y:a.y,queued:!!queued};return true;}
function advance(w,p,now=Date.now()){if(!p.approach)return {state:'idle'};const a=current(w,p,now);if(!a)return {state:'lost'};const queued=p.approach.queued;if(G.dist(p,a)<=1){stopApproach(p);return {state:'arrived',target:{x:a.x,y:a.y},queued};}if(a.x!==p.approach.x||a.y!==p.approach.y||!p.route.length){if(!approach(w,p,now,queued))return {state:'blocked'};}return {state:'walking'};}
function select(w,p,t,now=Date.now()){if(!G.valid(t?.x,t?.y))return false;const k=G.key(t.x,t.y),a=w.animals.get(k),tree=w.trees.get(k);const focus=a&&a.ready<=now?{kind:'animal',id:a.id}:tree&&tree.ready<=now?{kind:'tree',id:k}:null;if(!focus||G.dist(p,t)>16)return false;stopApproach(p);p.focus=focus;p.route=[];p.target=null;approach(w,p,now);return true;}
function current(w,p,now=Date.now()){const a=resolve(w,p.focus,now);if(!a||G.dist(p,a)>16){clear(p);return null;}return a;}
function next(w,p,now=Date.now(),manual=false){const a=current(w,p,now);if(!a||p.pendingAction||p.hp<=0)return null;if(G.dist(p,a)>1){if(!manual&&p.focusMode==='auto'&&p.focus.kind==='animal'&&!p.approach)approach(w,p,now,true);return null;}if(!manual&&(p.focusMode!=='auto'||p.focus.kind!=='animal'))return null;return {x:a.x,y:a.y};}
function status(w,p,now=Date.now()){const a=current(w,p,now),mode=p.focusMode==='auto'?'auto':'manual';return {mode,selected:a?{...p.focus,x:a.x,y:a.y,name:p.focus.kind==='animal'?a.species:G.treeType(a).name,inRange:G.dist(p,a)<=1,approaching:!!p.approach,queued:!!p.approach?.queued,hp:a.hp,max:a.max,behavior:p.focus.kind==='animal'?G.animalView(a,now).behavior:null,level:p.focus.kind==='tree'?G.treeType(a).level:null,seconds:p.focus.kind==='tree'?G.treeType(a).seconds:null}:null};}
module.exports={stop,setMode,clear,select,next,status,approach,advance,stopApproach};
