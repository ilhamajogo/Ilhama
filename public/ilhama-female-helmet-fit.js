(function(root){'use strict';
function validHead(h){return h&&[h.cx,h.top,h.span].every(Number.isFinite)&&h.span>=6;}
function validPlacement(p){return p&&[p.cx,p.cy,p.scale,p.angle].every(Number.isFinite)&&p.scale>0&&p.scale<10&&(p.flip===undefined||typeof p.flip==='boolean');}
function transfer(p,reference,target,angle,ratio){if(!validPlacement(p)||!validHead(reference)||!validHead(target)||!Number.isFinite(angle)||Math.abs(angle)>.8||!Number.isFinite(ratio)||ratio<.2||ratio>2)throw Error('Registro de cabeça inválido');const x=p.cx-reference.cx,y=p.cy-reference.top,C=Math.cos(angle)*ratio,S=Math.sin(angle)*ratio;return {cx:target.cx+C*x-S*y,cy:target.top+S*x+C*y,scale:p.scale*ratio,angle:p.angle+angle*180/Math.PI,...(p.flip===true?{flip:true}:{})};}
function initial(head,box){if(!validHead(head)||!box||!(box.w>0&&box.h>0))throw Error('Cabeça ou helmet indisponível');return {cx:head.cx,cy:head.top+head.span*.35,scale:head.span*1.18/box.w,angle:(head.angle||0)*180/Math.PI};}
const api={transfer,initial,validHead,validPlacement};if(typeof module==='object'&&module.exports)module.exports=api;else root.IlhamaFemaleHelmetFit=api;
})(typeof window==='undefined'?globalThis:window);
