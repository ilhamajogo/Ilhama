'use strict';
const base=10;
const tiers=Object.freeze({cloth_bag:20});
function used(bag){return Object.values(bag||{}).filter(n=>Number.isInteger(n)&&n>0).length;}
function capacity(p){return Object.hasOwn(tiers,p.gear?.back)?tiers[p.gear.back]:base;}
function status(p){return {used:used(p.bag),capacity:capacity(p)};}
function simulate(bag,remove={},add={}){const next={...bag};for(const [id,n] of Object.entries(remove)){if((next[id]||0)<n)return null;next[id]-=n;if(!next[id])delete next[id];}for(const [id,n] of Object.entries(add)){if((next[id]||0)+n>999)return null;next[id]=(next[id]||0)+n;}return next;}
function allows(p,remove={},add={}){const next=simulate(p.bag,remove,add);return !!next&&used(next)<=Math.max(capacity(p),used(p.bag));}
module.exports={base,tiers,used,capacity,status,simulate,allows};
