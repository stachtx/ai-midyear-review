import express from 'express';
import cors from 'cors';
import path from 'node:path';
import {JsonStore} from './store.js';
import {domainRouter} from './routes.js';
import {aiRouter} from './ai-routes.js';

export function createApp({
  origin=process.env.FRONTEND_ORIGIN || 'http://localhost:4200',
  store=new JsonStore(process.env.DATA_FILE || path.resolve('data/db.json')),
  apiKey=process.env.GEMINI_API_KEY,
  model=process.env.GEMINI_MODEL || 'gemini-2.5-flash',
  generate,
}={}){
  const app=express();
  app.disable('x-powered-by');
  app.set('trust proxy',1);
  app.use(cors({origin:origin.split(',').map(o=>o.trim()).filter(Boolean),allowedHeaders:['content-type','x-demo-user-id']}));
  app.use(express.json({limit:'80kb'}));
  app.get('/health',(_req,res)=>res.json({status:'ok'}));
  app.use('/',domainRouter(store));
  app.use('/api',aiRouter(store,{apiKey,model,generate}));
  app.use((req,res)=>res.status(404).json({error:'Endpoint not found'}));
  app.use((error,_req,res,_next)=>{
    if(error.type==='entity.too.large')return res.status(413).json({error:'Request too large'});
    if(error instanceof SyntaxError && 'body'in error)return res.status(400).json({error:'Invalid JSON'});
    console.error('[API]',error);
    return res.status(500).json({error:'Internal server error'});
  });
  return app;
}
