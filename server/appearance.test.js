const test=require('node:test'),assert=require('node:assert/strict');
const {validateAppearance,defaults}=require('../public/assets/appearance/validate');
test('preserva as escolhas anteriores em uma edição parcial',()=>{assert.deepEqual(validateAppearance({skin:'deep'},{...defaults,body:'female',hairColor:'red'}),{body:'female',skin:'deep',hairColor:'red',hairStyle:'original'});});
test('mesmas cores para ambos os modelos',()=>{for(const body of ['male','female'])assert.ok(validateAppearance({body,skin:'medium',hairColor:'gray'}));});
test('rejeita IDs inexistentes, campos de jogo e penteados não disponíveis',()=>{for(const v of [{skin:'invalid'},{level:20},{hairStyle:'short'},[],null])assert.equal(validateAppearance(v),null);});
