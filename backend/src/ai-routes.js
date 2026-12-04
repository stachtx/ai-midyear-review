import { Router } from 'express';
import {rateLimit} from 'express-rate-limit';
import {find,newId,now,fail} from './domain.js';
import {generateReviewContent} from './gemini.js';

function annotate(answers,questions,role){
  return answers.map(a=>{
    const question=questions.find(q=>q.id===a.questionId&&q.respondents.includes(role));
    return {question:question?.title||'(unknown)',questionType:a.questionType,value:a.value};
  });
}
export function aiRouter(store,{apiKey,model,generate=generateReviewContent}={}){
  const router=Router();
  router.use(rateLimit({windowMs:3600000,limit:10,standardHeaders:'draft-8',legacyHeaders:false}));
  router.post('/review-assignments/:assignmentId/ai-summary',async(req,res,next)=>{
    try{
      const selection=await store.read(db=>{
        const user=db.users.find(u=>u.id===req.get('x-demo-user-id'));
        if(!user?.roles?.includes('manager'))return fail(403,'Manager demo profile required');
        const assignment=find(db,'reviewAssignments',req.params.assignmentId);
        if(!assignment)return fail(404,'Review assignment not found');
        if(assignment.managerId!==user.id)return fail(403,'Not assigned manager');
        const responses=db.reviewResponses.filter(r=>r.reviewAssignmentId===assignment.id&&r.status==='submitted');
        const manager=responses.find(r=>r.respondentRole==='manager');
        const employee=responses.find(r=>r.respondentRole==='reviewee');
        const requests=db.feedbackRequests.filter(f=>f.reviewAssignmentId===assignment.id);
        const peers=requests.flatMap(request=>db.feedbackResponses.filter(r=>r.feedbackRequestId===request.id&&r.status==='submitted').map(response=>({request,response})));
        if(!manager&&!employee&&!peers.length)return fail(409,'No submitted responses to summarize');
        return {
          assignmentId:assignment.id,createdById:user.id,
          sources:{managerResponseId:manager?.id??null,revieweeResponseId:employee?.id??null,feedbackResponseIds:peers.map(p=>p.response.id)},
          promptData:{
            assignment:{reviewId:assignment.id,templateName:assignment.templateSnapshot.name},
            managerReview:manager?annotate(manager.answers,assignment.templateSnapshot.questions,'manager'):null,
            employeeReview:employee?annotate(employee.answers,assignment.templateSnapshot.questions,'reviewee'):null,
            feedback:peers.map(({request,response})=>({answers:annotate(response.answers,request.feedbackTemplateSnapshot.questions,'peer')})),
          },
        };
      });
      if(selection.error)return res.status(selection.status).json({error:selection.error});
      const content=await generate(selection.promptData,{apiKey,model});
      const result=await store.transaction(db=>{
        const assignment=find(db,'reviewAssignments',selection.assignmentId);
        if(!assignment||assignment.managerId!==selection.createdById)return {...fail(409,'Review changed during generation'),changed:false};
        const t=now();
        const entity={id:newId(),reviewAssignmentId:selection.assignmentId,createdById:selection.createdById,sources:selection.sources,content,status:'generated',modelName:model,generatedAt:t,updatedAt:t,approvedAt:null,sharedAt:null};
        db.aiSummaries.push(entity);return {entity};
      });
      if(result.error)return res.status(result.status).json({error:result.error});
      return res.status(201).json(result.entity);
    }catch(error){
      if(error.status===503)return res.status(503).json({error:'Gemini API key is missing'});
      if(['AbortError','TimeoutError'].includes(error.name))return res.status(504).json({error:'AI provider timed out'});
      console.error('[Gemini]',error.message);
      return res.status(502).json({error:'AI summary unavailable'});
    }
  });
  return router;
}
