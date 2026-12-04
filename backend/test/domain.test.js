import test from 'node:test';
import assert from 'node:assert/strict';
import {validateAnswers,validateTemplate,templateSnapshot} from '../src/domain.js';
const template={name:'Test',formType:'performance_review',status:'active',version:1,questions:[
  {id:'q',title:'Question',respondents:['manager'],required:true,questionType:'rating',ratingScale:{min:1,max:5}},
  {id:'self',title:'Self',respondents:['reviewee'],required:true,questionType:'text'},
]};
test('template validation',()=>assert.equal(validateTemplate(template),null));
test('audience-specific validation',()=>{
  assert.equal(validateAnswers([{questionId:'q',questionType:'rating',value:4}],template.questions,'manager'),null);
  assert.match(validateAnswers([],template.questions,'manager'),/Missing/);
  assert.match(validateAnswers([{questionId:'self',questionType:'text',value:'x'}],template.questions,'manager'),/wrong-role/);
});
test('rating min/max validation',()=>assert.match(validateAnswers([{questionId:'q',questionType:'rating',value:6}],template.questions,'manager'),/scale/));
test('snapshot is independent copy',()=>{
 const s=templateSnapshot(template);template.questions[0].title='Changed';assert.equal(s.questions[0].title,'Question');
});
