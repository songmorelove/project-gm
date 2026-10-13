// Local component fixture only. No credentials, database connection or writes.
import {createServer} from 'vite';
import react from '@vitejs/plugin-react';
import {fileURLToPath} from 'node:url';
import {loadIdentityPublicationEvidence} from '../pipe03-identity-publication-evidence.mjs';
import {prepareBilingualIdentityPublication} from '../../application/bilingual-identity-publication.mjs';
import {projectPostMatch} from '../../application/post-match-revisions.mjs';
import {loadNextBatchRehearsal} from '../../scripts/prepare-next-batch-rehearsal.mjs';
import {prepareCombinedMatchPublication} from '../../application/combined-match-publication.mjs';
const evidence=loadIdentityPublicationEvidence(),plan=prepareBilingualIdentityPublication(evidence);
const rows=projectPostMatch({[plan.receipt.sourceReference]:{report:evidence.report,hash:plan.receipt.reportHash,revision:plan.receipt.revision}},plan.bindings).appearances;
const root=fileURLToPath(new URL('./',import.meta.url)),repo=fileURLToPath(new URL('../../',import.meta.url));
const nextBatch=loadNextBatchRehearsal();
const nextRows=nextBatch.inputs.flatMap(input=>{
 const prepared=prepareCombinedMatchPublication(input,undefined,nextBatch.playerSnapshot.rows.map(p=>p.id));
 if(prepared.status!=='READY')throw Error('FIXTURE_EVIDENCE_INVALID');
 const r=prepared.command.report;
 return prepared.command.performances.map(p=>({canonicalPlayerId:p.canonicalPlayerId,sourceReference:p.fixtureReference,revision:1,date:r.date,
  opponent:p.club===r.home?r.away:r.home,home:r.home,away:r.away,homeScore:r.homeScore,awayScore:r.awayScore,
  selection:p.starter?'Started':p.appeared?'Substitute used':'Unused substitute',goals:p.goals,ownGoals:p.ownGoals,minutes:p.minutes,assists:p.assists}));
});
const historyHandler=(req,res)=>{
 const params=new URL(req.url,'http://127.0.0.1:3011').searchParams,id=params.get('player'),page=Number(params.get('page')??0);
 const p=rows.find(p=>p.canonicalPlayerId===id),r=evidence.report;
 res.setHeader('Content-Type','application/json');res.setHeader('Cache-Control','no-store');
 const base=p?{canonicalPlayerId:id,sourceReference:p.fixtureReference,revision:p.revision,date:r.date,opponent:p.club===r.home?r.away:r.home,home:r.home,away:r.away,homeScore:r.homeScore,awayScore:r.awayScore,selection:p.starter?'Started':p.appeared?'Substitute used':'Unused substitute',goals:p.goals,ownGoals:p.ownGoals,minutes:null,assists:null}:null;
 // Opt-in synthetic pagination UI fixture. Never written to any database.
 const synthetic=req.headers.referer?.includes('synthetic=1');
 const all=synthetic?Array.from({length:12},(_,i)=>({canonicalPlayerId:id,sourceReference:'SYNTHETIC-QC-'+i,revision:1,date:'2026-09-'+String(20-i).padStart(2,'0'),opponent:'QC OPPONENT '+(i+1),home:'SYNTHETIC HOME',away:'SYNTHETIC AWAY',homeScore:0,awayScore:0,selection:'Started',goals:0,ownGoals:0,minutes:null,assists:null})):req.headers.referer?.includes('/squad-qc.html')?nextRows.filter(p=>p.canonicalPlayerId===id).sort((a,b)=>b.date.localeCompare(a.date)):base?[base]:[];
 res.end(JSON.stringify({matches:all.slice(page*5,page*5+5),page,pageSize:5,total:all.length,hasPrevious:page>0,hasNext:page*5+5<all.length}));
};
const server=await createServer({configFile:false,envDir:false,define:{'process.env':'{}'},root,publicDir:repo+'public',cacheDir:repo+'node_modules/.vite-pipe03-qc',plugins:[react(),{name:'profile-fixture-api',configureServer(server){server.middlewares.use('/api/player-match-history',historyHandler);server.middlewares.use('/api/',(_req,res)=>{res.statusCode=403;res.end('Component fixture: other APIs disabled');});}}],resolve:{alias:{'@':repo,'next/image':root+'fixture-image.tsx'}},server:{host:'127.0.0.1',port:3011,strictPort:true,hmr:{port:3012},fs:{allow:[repo]}}});
await server.listen();console.log('Component fixture: http://127.0.0.1:3011/profile-qc.html');
for(const signal of ['SIGINT','SIGTERM'])process.on(signal,async()=>{await server.close();process.exit(0)});
