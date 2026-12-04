import 'dotenv/config';
import path from 'node:path';
import {JsonStore} from '../src/store.js';
const store=new JsonStore(process.env.DATA_FILE || path.resolve('data/db.json'));
const t='2026-12-04T00:00:00.000Z';
const users=[
 {id:'mock-manager-1',email:'manager@midyearreview.demo',firstName:'Demo',lastName:'Manager',roles:['manager'],createdAt:t},
 {id:'mock-employee-1',email:'employee1@midyearreview.demo',firstName:'Employee',lastName:'One',roles:['employee'],createdAt:t},
 {id:'mock-employee-2',email:'employee2@midyearreview.demo',firstName:'Employee',lastName:'Two',roles:['employee'],createdAt:t},
];
const templates=[
 {id:'demo-performance-review',name:'Mid-Year Performance Review',description:'Manager and employee assessment',formType:'performance_review',status:'active',version:1,questions:[
   {id:'self-achievements',title:'What were your main achievements?',required:true,respondents:['reviewee'],questionType:'text'},
   {id:'self-growth',title:'What skills would you like to develop?',required:true,respondents:['reviewee'],questionType:'text'},
   {id:'manager-achievements',title:'What were the employee’s main achievements?',required:true,respondents:['manager'],questionType:'text'},
   {id:'manager-performance',title:'Overall performance rating',required:true,respondents:['manager'],questionType:'rating',ratingScale:{min:1,max:5}},
 ],createdById:'mock-manager-1',createdAt:t,updatedAt:t},
 {id:'demo-peer-feedback',name:'Peer Feedback',description:'Feedback from a teammate',formType:'peer_feedback',status:'active',version:1,questions:[
   {id:'peer-strengths',title:'What are this colleague’s strengths?',required:true,respondents:['peer'],questionType:'text'},
   {id:'peer-improve',title:'What could this colleague improve?',required:false,respondents:['peer'],questionType:'text'},
 ],createdById:'mock-manager-1',createdAt:t,updatedAt:t}
];
const result=await store.transaction(db=>{
  const added=[];
  for(const record of users){if(!db.users.some(x=>x.id===record.id)){db.users.push(record);added.push(record.id);}}
  for(const record of templates){if(!db.templates.some(x=>x.id===record.id)){db.templates.push(record);added.push(record.id);}}
  return {added};
});
console.log('Seed complete. Added:',result.added.length?result.added.join(', '):'nothing (already present)');
