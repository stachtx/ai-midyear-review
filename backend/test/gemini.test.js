import test from 'node:test';
import assert from 'node:assert/strict';
import {generateReviewContent,validContent,buildPrompt} from '../src/gemini.js';
const content={overallSummary:'Summary',achievements:[],strengths:['Teamwork'],developmentAreas:[],futureGoals:[]};
test('valid model JSON',()=>assert.equal(validContent(content),true));
test('model request parses JSON schema result',async()=>{
 const result=await generateReviewContent({assignment:{},managerReview:[],employeeReview:[],feedback:[]},{apiKey:'testing',fetchImpl:async()=>({ok:true,json:async()=>({candidates:[{content:{parts:[{text:JSON.stringify(content)}]}}]})})});
 assert.deepEqual(result,content);
});
test('prompt distinguishes three sources',()=>{
 const text=buildPrompt({assignment:{},managerReview:[],employeeReview:[],feedback:[]});
 assert.match(text,/manager assessment/);assert.match(text,/peer feedback/);
});
