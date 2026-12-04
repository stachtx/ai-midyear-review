import 'dotenv/config';
import {readFile,stat} from 'node:fs/promises';
import path from 'node:path';
import {JsonStore} from '../src/store.js';
const source=path.resolve(process.argv[2] || '../frontend/db.json');
const target=path.resolve(process.env.DATA_FILE || 'data/db.json');
if(source===target)throw new Error('Source and target must differ');
try{await stat(target);throw new Error(`Target exists: ${target}. Back it up manually first.`);}catch(error){if(error.code!=='ENOENT')throw error;}
const old=JSON.parse(await readFile(source,'utf8'));
if(!Array.isArray(old.templates)||!Array.isArray(old.responses))throw new Error('Expected legacy db.json with templates[] and responses[]');
const store=new JsonStore(target);
await store.transaction(db=>{db.templates=old.templates;db.responses=old.responses;return {};});
console.log(`Migrated ${old.templates.length} templates, ${old.responses.length} legacy responses. Next: pnpm seed`);
console.log('IMPORTANT: legacy responses are preserved under /responses, NOT automatically linked to ReviewAssignments.');
