const {test}=require('node:test'),assert=require('node:assert/strict'),A=require('./appearance');
test('appearance accepts both bodies and palettes',()=>{for(const body of ['male','female'])assert.equal(A.validate({body,skin:'deep',hairColor:'gray'}).body,body);});
test('appearance rejects gameplay fields and unavailable hair',()=>{for(const v of [{level:20},{hairStyle:'braided'},{skin:'bad'},null,[]])assert.equal(A.validate(v),null);});
test('default appearance',()=>assert.deepEqual(A.validate({}),A.defaults));
