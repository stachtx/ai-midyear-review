import { Router } from 'express';
import { now, obj, str, fail, find, isManager, isEmployee, getActor, validateAnswers, validateTemplate, templateSnapshot, validateDueDate, newId } from './domain.js';

const asyncRoute = (fn) => (req,res,next) => Promise.resolve(fn(req,res)).catch(next);
const send = (res, result, code = 200) => result?.error ? res.status(result.status || 400).json({error:result.error}) : res.status(code).json(result?.entity ?? result);
const only = (item) => item?.status === 'submitted';
function actor(db, req, role) {
  const user = getActor(db,req);
  if (!user) return fail(401, 'Select a valid demo user using x-demo-user-id');
  if (role && !user.roles.includes(role)) return fail(403, 'Not permitted for selected demo role');
  return user;
}
function addNotification(db, recipientId, actorId, type, title, message, resourceType, resourceId) {
  db.notifications.push({id:newId(),recipientId,actorId,type,title,message,resourceType,resourceId,isRead:false,createdAt:now(),readAt:null});
}
function statusForResponses(db, assignment) {
  if (assignment.status === 'cancelled') return;
  const related = db.reviewResponses.filter((r) => r.reviewAssignmentId === assignment.id);
  const hasManager = related.some((r) => r.respondentRole === 'manager' && only(r));
  const hasEmployee = related.some((r) => r.respondentRole === 'reviewee' && only(r));
  const feedback = db.feedbackRequests.filter((r) => r.reviewAssignmentId === assignment.id);
  const feedbackComplete = feedback.every((request) => db.feedbackResponses.some((response) => response.feedbackRequestId === request.id && only(response)) || request.status === 'declined' || request.status === 'cancelled');
  if (hasManager && hasEmployee && feedbackComplete) { assignment.status='completed'; assignment.completedAt=now(); }
  else if (related.some((r) => only(r)) || feedback.some((r) => r.status === 'completed')) assignment.status='in_progress';
}
export function domainRouter(store) {
  const router = Router();
  const list = (path, collection, opts = {}) => {
    router.get(path, asyncRoute(async(req,res) => {
      const result = await store.read((db) => {
        const user = collection === 'templates' ? null : actor(db,req);
        if (user?.error) return user;
        let rows = db[collection];
        if (opts.access) rows = rows.filter((item) => opts.access(db,user,item));
        const filters = Object.entries(req.query).filter(([key,value]) => /^[a-zA-Z]\w*$/.test(key) && typeof value === 'string');
        return rows.filter((row) => filters.every(([key,value]) => String(row[key])===value));
      });
      send(res,result);
    }));
  };
  const get = (path, collection, access) => router.get(path, asyncRoute(async(req,res) => {
    const result = await store.read((db) => {
      const user = collection === 'templates' ? null : actor(db,req); if (user?.error) return user;
      const entity = find(db,collection,req.params.id);
      if (!entity) return fail(404,'Not found');
      if (access && !access(db,user,entity)) return fail(403,'Forbidden');
      return entity;
    });
    send(res,result);
  }));
  const assignmentAccess = (db,user,item) => user.roles.includes('manager') && item.managerId === user.id || item.revieweeId === user.id || db.feedbackRequests.some((f) => f.reviewAssignmentId === item.id && f.respondentId === user.id);
  const responseAccess = (db,user,item) => item.respondentId === user.id || find(db,'reviewAssignments',item.reviewAssignmentId)?.managerId === user.id;
  const requestAccess = (db,user,item) => item.respondentId === user.id || find(db,'reviewAssignments',item.reviewAssignmentId)?.managerId === user.id;
  const feedbackResponseAccess = (db,user,item) => {
    const request = find(db,'feedbackRequests',item.feedbackRequestId);
    return request && (request.respondentId === user.id || find(db,'reviewAssignments',request.reviewAssignmentId)?.managerId === user.id);
  };

  router.get('/users', asyncRoute(async(_req,res) => res.json(await store.list('users')))); // Demo profiles are public.
  router.get('/users/:id', asyncRoute(async(req,res) => {
    const u = await store.get('users',req.params.id);
    send(res,u ?? fail(404,'Not found'));
  }));
  list('/templates','templates');
  router.get('/templates/usage', asyncRoute(async(req,res) => {
    const result = await store.read((db) => {
      const user = actor(db,req,'manager');
      if (user.error) return user;
      const usage = {};
      for (const template of db.templates) {
        const reviewAssignments = db.reviewAssignments.filter((item) => item.templateId === template.id).length;
        const feedbackRequests = db.feedbackRequests.filter((item) => item.feedbackTemplateId === template.id).length;
        usage[template.id] = { reviewAssignments, feedbackRequests, total: reviewAssignments + feedbackRequests };
      }
      return usage;
    });
    send(res,result);
  }));
  get('/templates/:id','templates');
  router.post('/templates', asyncRoute(async(req,res) => {
    const result = await store.transaction((db) => {
      const user = actor(db,req,'manager'); if (user.error) return {...user,changed:false};
      const body = req.body;
      const error = validateTemplate(body); if (error) return {...fail(400,error),changed:false};
      const id = typeof body.id === 'string' && body.id ? body.id : newId();
      if (find(db,'templates',id)) return {...fail(409,'Duplicate template ID'),changed:false};
      const entity = { ...body, id, createdById:user.id, createdAt:now(),updatedAt:now() };
      db.templates.push(entity); return {entity};
    });
    send(res,result,201);
  }));
  router.patch('/templates/:id', asyncRoute(async(req,res) => {
    const result = await store.transaction((db) => {
      const user=actor(db,req,'manager'); if(user.error)return {...user,changed:false};
      const old=find(db,'templates',req.params.id); if(!old)return {...fail(404,'Template not found'),changed:false};
      const allowed=['name','description','formType','status','version','questions'];
      if(!obj(req.body)||Object.keys(req.body).some(k=>!allowed.includes(k)))return {...fail(400,'Invalid fields'),changed:false};
      const next={...old,...req.body,updatedAt:now()};
      const error=validateTemplate(next);if(error)return {...fail(400,error),changed:false};
      Object.assign(old,next);return {entity:old};
    });send(res,result);
  }));
  router.delete('/templates/:id', asyncRoute(async(req,res) => {
    const result = await store.transaction((db) => {
      const user = actor(db,req,'manager');
      if (user.error) return { ...user, changed:false };
      const index = db.templates.findIndex((template) => template.id === req.params.id);
      if (index < 0) return { ...fail(404,'Template not found'), changed:false };
      const usedByReview = db.reviewAssignments.some((item) => item.templateId === req.params.id);
      const usedByFeedback = db.feedbackRequests.some((item) => item.feedbackTemplateId === req.params.id);
      if (usedByReview || usedByFeedback) {
        return { ...fail(409,'Template has already been assigned and cannot be deleted'), changed:false };
      }
      db.templates.splice(index, 1);
      return { entity:{ deleted:true } };
    });
    if (result?.error) return send(res,result);
    return res.status(204).end();
  }));
  // JSON Server compatibility for old Angular code, no new writes should target /responses.
  list('/responses','responses');
  get('/responses/:id','responses');
  router.post('/responses', asyncRoute(async(req,res) => {
    const result=await store.transaction(db=>{
      const user=actor(db,req);if(user.error)return {...user,changed:false};
      if(!obj(req.body)||!str(req.body.templateId)||!Array.isArray(req.body.answers))return {...fail(400,'Legacy response requires templateId and answers'),changed:false};
      const entity={...req.body,id:req.body.id || newId()};
      if(find(db,'responses',entity.id))return {...fail(409,'Duplicate response'),changed:false};
      db.responses.push(entity);return {entity};
    });send(res,result,201);
  }));

  list('/review-assignments','reviewAssignments',{access:assignmentAccess});
  get('/review-assignments/:id','reviewAssignments',assignmentAccess);
  router.post('/review-assignments', asyncRoute(async(req,res)=>{
    const result=await store.transaction(db=>{
      const user=actor(db,req,'manager');if(user.error)return {...user,changed:false};
      const {templateId,revieweeId,dueDate} = req.body ?? {};
      const template=find(db,'templates',templateId);
      if(!template||template.formType!=='performance_review'||template.status!=='active')return {...fail(400,'Select an active performance_review template'),changed:false};
      if(!isEmployee(db,revieweeId)||revieweeId===user.id)return {...fail(400,'Select an employee'),changed:false};
      if(!validateDueDate(dueDate))return {...fail(400,'Invalid dueDate'),changed:false};
      const id=newId();
      const entity={id,templateId,templateSnapshot:templateSnapshot(template),revieweeId,managerId:user.id,assignedById:user.id,status:'published',archivedAt:null,createdAt:now(),publishedAt:now(),...(dueDate?{dueDate}:{}),completedAt:null,managerReviewSharedAt:null};
      db.reviewAssignments.push(entity);
      addNotification(db,revieweeId,user.id,'review_published','New performance review','A performance review was assigned to you','review_assignment',id);
      return {entity};
    });send(res,result,201);
  }));
  router.patch('/review-assignments/:id', asyncRoute(async(req,res)=>{
    const result=await store.transaction(db=>{
      const user=actor(db,req,'manager');if(user.error)return {...user,changed:false};
      const item=find(db,'reviewAssignments',req.params.id);if(!item)return {...fail(404,'Not found'),changed:false};
      if(item.managerId!==user.id)return {...fail(403,'Forbidden'),changed:false};
      if(!obj(req.body)||Object.keys(req.body).some(k=>!['dueDate','status','managerReviewSharedAt','archived'].includes(k)))return {...fail(400,'Invalid patch'),changed:false};
      if('dueDate'in req.body&&!validateDueDate(req.body.dueDate))return {...fail(400,'Invalid dueDate'),changed:false};
      if('status'in req.body && req.body.status!=='cancelled')return {...fail(400,'Only cancellation supported via status patch'),changed:false};
      if('managerReviewSharedAt'in req.body && req.body.managerReviewSharedAt!=='now')return {...fail(400,'Set managerReviewSharedAt to "now"'),changed:false};
      if ('archived' in req.body) {
        if (typeof req.body.archived !== 'boolean') return {...fail(400,'archived must be a boolean'),changed:false};
        if (Object.keys(req.body).length !== 1) return {...fail(400,'Archive must be a separate request'),changed:false};
        if (req.body.archived && !['completed','cancelled'].includes(item.status))
          return {...fail(409,'Only completed or cancelled reviews can be archived'),changed:false};
        if (req.body.archived === !!item.archivedAt)
          return {...fail(409,'Review already has the requested archive state'),changed:false};
        item.archivedAt = req.body.archived ? now() : null;
        return {entity:item};
      }
      if(item.status==='cancelled')return {...fail(409,'Assignment cancelled'),changed:false};
      if(req.body.status==='cancelled') {
        if(item.status==='completed')return {...fail(409,'Completed review cannot be cancelled'),changed:false};
        item.status='cancelled';
        for (const request of db.feedbackRequests.filter(r=>r.reviewAssignmentId===item.id)) {
          if(request.status==='pending'||request.status==='in_progress') request.status='cancelled';
        }
      }
      if('dueDate'in req.body)item.dueDate=req.body.dueDate;
      if(req.body.managerReviewSharedAt==='now')item.managerReviewSharedAt=now();
      return {entity:item};
    });send(res,result);
  }));

  list('/review-responses','reviewResponses',{access:responseAccess});
  get('/review-responses/:id','reviewResponses',responseAccess);
  router.post('/review-responses', asyncRoute(async(req,res)=>{
    const result=await store.transaction(db=>{
      const user=actor(db,req);if(user.error)return {...user,changed:false};
      const {reviewAssignmentId,respondentRole,answers,status='submitted'}=req.body??{};
      const assignment=find(db,'reviewAssignments',reviewAssignmentId);
      if(!assignment)return {...fail(404,'Review assignment not found'),changed:false};
      if(assignment.status==='cancelled'||assignment.status==='draft')return {...fail(409,'Assignment not available'),changed:false};
      const expected=respondentRole==='manager'?assignment.managerId:respondentRole==='reviewee'?assignment.revieweeId:null;
      if(!expected||expected!==user.id)return {...fail(403,'Not allowed to respond for this role'),changed:false};
      if(!['draft','in_progress','submitted'].includes(status))return {...fail(400,'Invalid status'),changed:false};
      if(db.reviewResponses.some(r=>r.reviewAssignmentId===reviewAssignmentId&&r.respondentRole===respondentRole))return {...fail(409,'Response already exists; use PATCH'),changed:false};
      const error=validateAnswers(answers,assignment.templateSnapshot.questions,respondentRole,status==='submitted');
      if(error)return {...fail(400,error),changed:false};
      const t=now();const entity={id:newId(),reviewAssignmentId,respondentId:user.id,respondentRole,status,answers,createdAt:t,updatedAt:t,submittedAt:status==='submitted'?t:null};
      db.reviewResponses.push(entity);statusForResponses(db,assignment);
      return {entity};
    });send(res,result,201);
  }));
  router.patch('/review-responses/:id', asyncRoute(async(req,res)=>{
    const result=await store.transaction(db=>{
      const user=actor(db,req);if(user.error)return {...user,changed:false};
      const old=find(db,'reviewResponses',req.params.id);if(!old)return {...fail(404,'Response not found'),changed:false};
      if(old.respondentId!==user.id)return {...fail(403,'Forbidden'),changed:false};
      if(old.status==='submitted')return {...fail(409,'Submitted response cannot be edited'),changed:false};
      if(!obj(req.body)||Object.keys(req.body).some(k=>!['answers','status'].includes(k)))return {...fail(400,'Invalid patch'),changed:false};
      const status=req.body.status??old.status;
      if(!['draft','in_progress','submitted'].includes(status))return {...fail(400,'Invalid status'),changed:false};
      const answers=req.body.answers??old.answers;
      const assignment=find(db,'reviewAssignments',old.reviewAssignmentId);
      if(!assignment||assignment.status==='cancelled')return {...fail(409,'Assignment cancelled'),changed:false};
      const error=validateAnswers(answers,assignment.templateSnapshot.questions,old.respondentRole,status==='submitted');if(error)return {...fail(400,error),changed:false};
      Object.assign(old,{answers,status,updatedAt:now(),submittedAt:status==='submitted'?now():null});
      statusForResponses(db,assignment);return {entity:old};
    });send(res,result);
  }));

  list('/feedback-requests','feedbackRequests',{access:requestAccess});
  get('/feedback-requests/:id','feedbackRequests',requestAccess);
  router.post('/feedback-requests', asyncRoute(async(req,res)=>{
    const result=await store.transaction(db=>{
      const user=actor(db,req,'manager');if(user.error)return {...user,changed:false};
      const {reviewAssignmentId,feedbackTemplateId,respondentId,dueDate}=req.body??{};
      const assignment=find(db,'reviewAssignments',reviewAssignmentId);
      if(!assignment||assignment.managerId!==user.id)return {...fail(404,'Review assignment not found'),changed:false};
      if(assignment.status==='cancelled')return {...fail(409,'Assignment cancelled'),changed:false};
      const template=find(db,'templates',feedbackTemplateId);
      if(!template||template.formType!=='peer_feedback'||template.status!=='active')return {...fail(400,'Select an active peer_feedback template'),changed:false};
      if(!isEmployee(db,respondentId)||[assignment.revieweeId,assignment.managerId].includes(respondentId))return {...fail(400,'Select another employee as peer'),changed:false};
      if(!validateDueDate(dueDate))return {...fail(400,'Invalid dueDate'),changed:false};
      if(db.feedbackRequests.some(f=>f.reviewAssignmentId===reviewAssignmentId&&f.respondentId===respondentId&&f.status!=='cancelled'))return {...fail(409,'Peer already requested for this review'),changed:false};
      const entity={id:newId(),reviewAssignmentId,feedbackTemplateId,feedbackTemplateSnapshot:templateSnapshot(template),requestedById:user.id,respondentId,status:'pending',requestedAt:now(),...(dueDate?{dueDate}:{}),completedAt:null};
      db.feedbackRequests.push(entity);
      statusForResponses(db,assignment);
      addNotification(db,respondentId,user.id,'feedback_requested','Feedback requested','You have a peer feedback request','feedback_request',entity.id);
      return {entity};
    });send(res,result,201);
  }));
  router.patch('/feedback-requests/:id', asyncRoute(async(req,res)=>{
    const result=await store.transaction(db=>{
      const user=actor(db,req);if(user.error)return {...user,changed:false};
      const item=find(db,'feedbackRequests',req.params.id);if(!item)return {...fail(404,'Not found'),changed:false};
      const assignment=find(db,'reviewAssignments',item.reviewAssignmentId);
      if(!obj(req.body)||Object.keys(req.body).some(k=>!['status'].includes(k)))return {...fail(400,'Invalid patch'),changed:false};
      const status=req.body.status;
      if(status==='declined' && item.respondentId!==user.id || status==='cancelled' && assignment.managerId!==user.id || !['declined','cancelled'].includes(status))return {...fail(403,'Invalid transition/actor'),changed:false};
      if(!['pending','in_progress'].includes(item.status))return {...fail(409,'Cannot change completed request'),changed:false};
      item.status=status;statusForResponses(db,assignment);return {entity:item};
    });send(res,result);
  }));
  list('/feedback-responses','feedbackResponses',{access:feedbackResponseAccess});
  get('/feedback-responses/:id','feedbackResponses',feedbackResponseAccess);
  router.post('/feedback-responses', asyncRoute(async(req,res)=>{
    const result=await store.transaction(db=>{
      const user=actor(db,req);if(user.error)return {...user,changed:false};
      const {feedbackRequestId,status='submitted',answers}=req.body??{};
      const request=find(db,'feedbackRequests',feedbackRequestId);
      if(!request)return {...fail(404,'Feedback request not found'),changed:false};
      if(request.respondentId!==user.id)return {...fail(403,'Forbidden'),changed:false};
      if(!['pending','in_progress'].includes(request.status))return {...fail(409,'Request not active'),changed:false};
      if(!['draft','in_progress','submitted'].includes(status))return {...fail(400,'Invalid status'),changed:false};
      if(db.feedbackResponses.some(r=>r.feedbackRequestId===feedbackRequestId))return {...fail(409,'Feedback already exists; use PATCH'),changed:false};
      const error=validateAnswers(answers,request.feedbackTemplateSnapshot.questions,'peer',status==='submitted');if(error)return {...fail(400,error),changed:false};
      const t=now();const entity={id:newId(),feedbackRequestId,respondentId:user.id,status,answers,createdAt:t,updatedAt:t,submittedAt:status==='submitted'?t:null};
      db.feedbackResponses.push(entity);
      request.status=status==='submitted'?'completed':'in_progress';
      if(status==='submitted')request.completedAt=t;
      statusForResponses(db,find(db,'reviewAssignments',request.reviewAssignmentId));
      return {entity};
    });send(res,result,201);
  }));
  router.patch('/feedback-responses/:id', asyncRoute(async(req,res)=>{
    const result=await store.transaction(db=>{
      const user=actor(db,req);if(user.error)return {...user,changed:false};
      const old=find(db,'feedbackResponses',req.params.id);if(!old)return {...fail(404,'Not found'),changed:false};
      if(old.respondentId!==user.id)return {...fail(403,'Forbidden'),changed:false};
      if(old.status==='submitted')return {...fail(409,'Already submitted'),changed:false};
      if(!obj(req.body)||Object.keys(req.body).some(k=>!['answers','status'].includes(k)))return {...fail(400,'Invalid patch'),changed:false};
      const status=req.body.status??old.status;
      if(!['draft','in_progress','submitted'].includes(status))return {...fail(400,'Invalid status'),changed:false};
      const request=find(db,'feedbackRequests',old.feedbackRequestId);
      if(!request||!['pending','in_progress'].includes(request.status))return {...fail(409,'Feedback request is no longer active'),changed:false};
      const assignment=find(db,'reviewAssignments',request.reviewAssignmentId);
      if(!assignment||assignment.status==='cancelled')return {...fail(409,'Assignment cancelled'),changed:false};
      const answers=req.body.answers??old.answers;
      const error=validateAnswers(answers,request.feedbackTemplateSnapshot.questions,'peer',status==='submitted');if(error)return {...fail(400,error),changed:false};
      Object.assign(old,{answers,status,updatedAt:now(),submittedAt:status==='submitted'?now():null});
      request.status=status==='submitted'?'completed':'in_progress';
      if(status==='submitted')request.completedAt=now();
      statusForResponses(db,find(db,'reviewAssignments',request.reviewAssignmentId));
      return {entity:old};
    });send(res,result);
  }));

  list('/ai-summaries','aiSummaries',{access:(db,user,item)=>find(db,'reviewAssignments',item.reviewAssignmentId)?.managerId===user.id});
  get('/ai-summaries/:id','aiSummaries',(db,user,item)=>{const a=find(db,'reviewAssignments',item.reviewAssignmentId);return a && (a.managerId===user.id || (a.revieweeId===user.id && !!item.sharedAt));});
  router.patch('/ai-summaries/:id', asyncRoute(async(req,res)=>{
    const result=await store.transaction(db=>{
      const user=actor(db,req,'manager');if(user.error)return {...user,changed:false};
      const item=find(db,'aiSummaries',req.params.id);if(!item)return {...fail(404,'Not found'),changed:false};
      const assignment=find(db,'reviewAssignments',item.reviewAssignmentId);
      if(assignment.managerId!==user.id)return {...fail(403,'Forbidden'),changed:false};
      if(!obj(req.body)||Object.keys(req.body).some(k=>!['content','status','share'].includes(k)))return {...fail(400,'Invalid patch'),changed:false};
      if(req.body.content!==undefined){
        const c=req.body.content;
        if(!obj(c)||typeof c.overallSummary!=='string'||['achievements','strengths','developmentAreas','futureGoals'].some(k=>!Array.isArray(c[k])||c[k].some(v=>typeof v!=='string')))return {...fail(400,'Invalid summary content'),changed:false};
        item.content=c;item.status='edited';
      }
      if(req.body.status!==undefined){
        if(req.body.status!=='approved')return {...fail(400,'Only approval is supported'),changed:false};
        item.status='approved';item.approvedAt=now();
      }
      if(req.body.share===true){
        if(item.status!=='approved')return {...fail(409,'Approve summary before sharing'),changed:false};
        item.sharedAt=now();
        addNotification(db,assignment.revieweeId,user.id,'summary_shared','Review summary shared','Your review summary is available','ai_summary',item.id);
      }
      item.updatedAt=now();return {entity:item};
    });send(res,result);
  }));
  list('/notifications','notifications',{access:(db,user,item)=>item.recipientId===user.id});
  router.patch('/notifications/:id', asyncRoute(async(req,res)=>{
    const result=await store.transaction(db=>{
      const user=actor(db,req);if(user.error)return {...user,changed:false};
      const item=find(db,'notifications',req.params.id);if(!item)return {...fail(404,'Not found'),changed:false};
      if(item.recipientId!==user.id)return {...fail(403,'Forbidden'),changed:false};
      if(!obj(req.body)||req.body.isRead!==true)return {...fail(400,'Use {"isRead":true}'),changed:false};
      item.isRead=true;item.readAt=now();return {entity:item};
    });send(res,result);
  }));

  // Aggregated read model for manager review details (no private peer access for reviewee).
  router.get('/review-assignments/:id/details', asyncRoute(async(req,res)=>{
    const result=await store.read(db=>{
      const user=actor(db,req);if(user.error)return user;
      const assignment=find(db,'reviewAssignments',req.params.id);if(!assignment)return fail(404,'Not found');
      if(!assignmentAccess(db,user,assignment))return fail(403,'Forbidden');
      const isOwner=user.id===assignment.managerId;
      return {assignment,
        reviewResponses:db.reviewResponses.filter(r=>r.reviewAssignmentId===assignment.id&&(isOwner||r.respondentId===user.id)),
        feedbackRequests:db.feedbackRequests.filter(r=>r.reviewAssignmentId===assignment.id&&(isOwner||r.respondentId===user.id)),
        feedbackResponses:isOwner?db.feedbackResponses.filter(r=>db.feedbackRequests.some(f=>f.id===r.feedbackRequestId&&f.reviewAssignmentId===assignment.id)):[],
        aiSummaries:isOwner?db.aiSummaries.filter(s=>s.reviewAssignmentId===assignment.id):db.aiSummaries.filter(s=>s.reviewAssignmentId===assignment.id&&s.sharedAt),
      };
    });send(res,result);
  }));
  return router;
}
