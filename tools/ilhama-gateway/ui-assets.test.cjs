"use strict";
const {test}=require("node:test"),assert=require("node:assert/strict");
const fs=require("node:fs"),os=require("node:os"),path=require("node:path"),crypto=require("node:crypto");
const {PNG}=require("pngjs");
const {prepare,cropIcon,crops}=require("./prepare-ui-assets.cjs");
test("crop preserves transparency and original icon",()=>{
  const p=new PNG({width:2,height:2});p.data.fill(0);p.data[0]=255;p.data[3]=255;
  const out=cropIcon(p,[0,0,2,2],16);
  assert.equal(out.width,16);assert.equal(out.data[3],0);
  assert.ok(out.data.some((v,i)=>i%4===3&&v>0));
});
test("uploaded sheets produce all named verified icons",t=>{
  const root=fs.mkdtempSync(path.join(os.tmpdir(),"ilhama-ui-"));
  t.after(()=>fs.rmSync(root,{recursive:true,force:true}));
  const files=prepare(root);assert.equal(files.length,Object.keys(crops).length);
  for(const f of files){
    const bytes=fs.readFileSync(path.join(root,"ilhama-ui",f.name)),png=PNG.sync.read(bytes);
    assert.equal(crypto.createHash("sha256").update(bytes).digest("hex"),f.sha256);
    assert.equal(png.width,96);assert.equal(png.height,96);
    assert.ok(png.data.some((v,i)=>i%4===3&&v>0),f.name);
  }
});
