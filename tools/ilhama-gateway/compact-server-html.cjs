"use strict";
const fs=require("node:fs"),path=require("node:path"),z=require("node:zlib"),assert=require("node:assert/strict"),crypto=require("node:crypto"),prefix="const vorvikHtml=";
function migrate(server,existing){
 const line=server.split("\n").find(l=>l.startsWith(prefix));assert.ok(line?.endsWith(";"),"HTML declaration missing");
 const expr=line.slice(prefix.length,-1),html=expr.startsWith('"')?JSON.parse(expr):new Function("require","Buffer",line+"\nreturn vorvikHtml;")(require,Buffer);
 assert.equal(typeof html,"string");assert.ok(html.startsWith("<!doctype html>"));assert.ok(html.includes("/vorvik-alpha.js"));if(existing!==undefined)assert.equal(html,existing,"Editable source differs from deployed HTML");
 const bytes=Buffer.from(html,"utf8"),gzip=z.gzipSync(bytes,{level:9}).toString("base64"),nextLine=prefix+'require("node:zlib").gunzipSync(Buffer.from('+JSON.stringify(gzip)+',"base64"),{maxOutputLength:524288}).toString("utf8");',next=server.replace(line,nextLine);
 const restored=new Function("require","Buffer",nextLine+"\nreturn vorvikHtml;")(require,Buffer);assert.equal(restored,html);assert.ok(Buffer.byteLength(next)<=Buffer.byteLength(server));assert.ok(Buffer.byteLength(next)<=1048576);new Function(next);
 return {next,html,stats:{before:Buffer.byteLength(server),after:Buffer.byteLength(next),htmlBytes:bytes.length,sha256:crypto.createHash("sha256").update(bytes).digest("hex"),headroom:1048576-Buffer.byteLength(next),roundTrip:true}};
}
if(require.main===module){const serverFile=path.join(__dirname,"server.cjs"),htmlFile=path.join(__dirname,"vorvik-html-source.html"),result=migrate(fs.readFileSync(serverFile,"utf8"),fs.existsSync(htmlFile)?fs.readFileSync(htmlFile,"utf8"):undefined);fs.writeFileSync(serverFile,result.next);fs.writeFileSync(htmlFile,result.html);const auditFile=path.join(__dirname,"hunt-catalog-reference.json"),audit=JSON.parse(fs.readFileSync(auditFile,"utf8"));audit.nativeMapBatch50.htmlCompression=result.stats;fs.writeFileSync(auditFile,JSON.stringify(audit,null,2)+"\n");console.log(JSON.stringify(result.stats));}
module.exports={migrate};
