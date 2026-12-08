'use strict';
const G=require('./world');
function resolve(w,focus,now){if(!focus)return null;if(focus.kind==='animal'){return [...w.animals.values()].find(a=>a.id===focus.id&&a.ready<=now)||null;}if(focus.kind==='tree'){const t=w.trees.get(focus.id);return t&&t.ready<=now?t:null;}return null;}
function setMode(p,value){if(value!=='manual'&&value!=='auto')return false;p.focusMode=value;return true;}
function clear(p){p.focus=null;}
function select(w,p,t,now=Date.now()){if(!G.valid(t?.x,t?.y))return false;const k=G.key(t.x,t.y),a=w.animals.get(k),tree=w.trees.get(k);const focus=a&&a.ready<=now?{kind:'animal',id:a.id}:tree&&tree.ready<=now?{kind:'tree',id:k}:null;if(!focus||G.dist(p,t)>16)return false;p.focus=focus;p.route=[];p.target=null;return true;}
function current(w,p,now=Date.now()){const a=resolve(w,p.focus,now);if(!a||G.dist(p,a)>16){clear(p);return null;}return a;}
function next(w,p,now=Date.now(),manual=false){const a=current(w,p,now);if(!a||p.pendingAction||p.hp<=0||G.dist(p,a)>1)return null;if(!manual&&(p.focusMode!=='auto'||p.focus.kind!=='animal'))return null;return {x:a.x,y:a.y};}
function status(w,p,now=Date.now()){const a=current(w,p,now),mode=p.focusMode==='auto'?'auto':'manual';return {mode,selected:a?{...p.focus,x:a.x,y:a.y,name:p.focus.kind==='animal'?a.species:G.treeType(a).name,inRange:G.dist(p,a)<=1,hp:a.hp,max:a.max,level:p.focus.kind==='tree'?G.treeType(a).level:null,seconds:p.focus.kind==='tree'?G.treeType(a).seconds:null}:null};}
module.exports={setMode,clear,select,next,status};
