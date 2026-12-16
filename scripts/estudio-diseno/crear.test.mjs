import test from "node:test";
import assert from "node:assert/strict";
import {mkdtempSync,readFileSync,rmSync} from "node:fs";
import {tmpdir} from "node:os";
import path from "node:path";
import {catalog,parseProps} from "./catalogo.mjs";
import {prepare,create} from "./crear.mjs";

test("un par nuevo mantiene los estados, el tamaño y no pisa archivos",()=>{
  const {boards}=catalog();
  assert.throws(()=>prepare(boards,"Usuarios","../otra","X"));
  assert.throws(()=>prepare(boards,"Usuarios","campana","X"));
  assert.throws(()=>prepare(boards,"No-existe","Par-Test","X"));
  const files=prepare(boards,"Usuarios","Par-Test","A & B");
  const tmp=mkdtempSync(path.join(tmpdir(),"estudio-"));
  try{
    const folder=path.join(tmp,"Par-Test");
    create(folder,files);
    assert.throws(()=>create(folder,files));
    const manifest=JSON.parse(files.get("canvas.json"));
    assert.equal(manifest.order.length,2);
    assert.equal(manifest.boards["M-Par-Test.dc.html"].w,390);
    const html=readFileSync(path.join(folder,"Par-Test.dc.html"),"utf8");
    assert.match(html,/A &amp; B/);
    assert.ok(parseProps(html).estado.options.length);
    assert.ok(html.includes("../../lienzo/support.js"));
  }finally{rmSync(tmp,{recursive:true,force:true});}
});
