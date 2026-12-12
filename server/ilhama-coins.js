'use strict';
// Server-owned whole-number balance. Persisted independently of gold inside
// the existing player skills JSON; no client event can mint this currency.
function balance(p){const n=p?.skills?.ilhamaCoins;return Number.isSafeInteger(n)&&n>=0?n:0;}
module.exports={balance};
