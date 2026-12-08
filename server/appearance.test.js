const {test}=require('node:test'),assert=require('node:assert/strict'),A=require('./appearance');
test('appearance accepts both bodies and palettes',()=>{for(const body of ['male','female'])assert.equal(A.validate({body,skin:'deep',hairColor:'gray'}).body,body);});
test('appearance rejects gameplay fields and unavailable hair',()=>{for(const v of [{level:20},{hairStyle:'braided'},{skin:'bad'},null,[]])assert.equal(A.validate(v),null);});
test('default appearance',()=>assert.deepEqual(A.validate({}),A.defaults));

test('identity remains fixed after creation',()=>{const old=A.validate({body:'female',skin:'deep',hairColor:'brown'});for(const patch of [{body:'male'},{skin:'light'},{name:'Outro'},{body:'male',skin:'light',hairColor:'black'},{body:null},{skin:undefined}])assert.equal(A.update(old,patch),null);assert.deepEqual(A.update(old,{hairColor:'black'}),{...old,hairColor:'black'});assert.deepEqual(A.update(old,{body:'female',skin:'deep',hairColor:'gray'}),{...old,hairColor:'gray'});});
test('hair patch preserves all existing values and rejects invalid style',()=>{const old=A.validate({body:'male',skin:'warm',hairColor:'brown'});assert.deepEqual(A.update(old,{}),old);for(const patch of [null,[],{hairColor:'invalid'},{hairStyle:'braided'}])assert.equal(A.update(old,patch),null);});
