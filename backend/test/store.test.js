import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {JsonStore} from '../src/store.js';
test('legacy db shape expands automatically',async()=>{
 const dir=await mkdtemp(path.join(tmpdir(),'rh-'));try{
 const store=new JsonStore(path.join(dir,'db.json'));
 const created=await store.create('templates',{name:'X'});
 assert.equal((await store.get('templates',created.entity.id)).name,'X');
 assert.deepEqual(await store.list('reviewAssignments'),[]);
 }finally{await rm(dir,{recursive:true,force:true});}
});
test('concurrent creation serialized',async()=>{
 const dir=await mkdtemp(path.join(tmpdir(),'rh-'));try{
 const store=new JsonStore(path.join(dir,'db.json'));
 await Promise.all(Array.from({length:10},(_,i)=>store.create('notifications',{id:String(i)})));
 assert.equal((await store.list('notifications')).length,10);
 }finally{await rm(dir,{recursive:true,force:true});}
});
