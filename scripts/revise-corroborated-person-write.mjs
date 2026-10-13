// Schema-contract correction only. Preserve the reviewed v1 artifact and all identities/values/IDs.
import {readFileSync,writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
import {isDeepStrictEqual as same} from 'node:util';
import {buildCorroboratedPersonWrite,loadCorroboratedPersonWrite,corroboratedWriteOutput} from './propose-corroborated-person-write.mjs';
import {digest} from './rehearse-historical-people.mjs';

const base='data-staging/thai-league-2/2025-26/';
export const revisedProposalPath=base+'edition-208-corroborated-person-write-proposal-v2-20261012.json';
export const schemaObservationPath=base+'edition-208-corroborated-person-schema-observation-20261012.json';
const originalHash='b76f75eebef3a71fc1a20cf5d72528cacfa2fb1af8c8805330844794ce51c370';
const schemaHash='35c9ac9940e27b5dc0cbd3e4686752b26dc3ab47d0ddb030607dd3406e6a5b6c';
const sha=b=>createHash('sha256').update(b).digest('hex');
const check=(ok,code)=>{if(!ok)throw Error(code);};

export function reviseCorroboratedWrite(original,schemaObservation) {
  check(digest(original)==='e0a9bf2b281a0cd0573f3496d1a6a2ee92fb3425410e4368df519060d01e5bd8','EXACT_ORIGINAL_REQUIRED');
  check(schemaObservation.projectId==='fkfzuvuiqlvioamcnyqe'&&schemaObservation.readOnly==='on'&&
    schemaObservation.replicationRole==='origin'&&digest(schemaObservation.schema)===schemaHash,'REVIEWED_SCHEMA_REQUIRED');
  const result=structuredClone(original);
  const fieldCheck=schemaObservation.schema.constraints.find(c=>c.name==='project_gm_player_fact_evidence_field_check');
  check(fieldCheck?.validated===true&&fieldCheck.definition.includes("'officialName'::text")&&
    !fieldCheck.definition.includes("'fullName'::text"),'OFFICIAL_NAME_CONTRACT_REQUIRED');
  let corrected=0;
  result.inserts.facts=result.inserts.facts.map(f=>{
    check(['fullName','dob'].includes(f.field),'UNEXPECTED_FACT_FIELD');
    if(f.field==='fullName'){corrected++;return {...f,field:'officialName'};}return f;
  });
  check(corrected===60,'EXACT_SIXTY_NAME_FIELDS_REQUIRED');
  result.revision=2;
  result.supersedes={path:corroboratedWriteOutput,sha256:originalHash,reason:
    'v1 incorrectly used a UI/core field label fullName as a database evidence field. Correct to officialName before any SQL execution.'};
  result.schemaCorrection={schemaObservationPath,schemaSha256:schemaHash,fieldChanges:60,
    from:'fullName',to:'officialName',allRowIdsPreserved:true,allFactValuesPreserved:true,
    scopeExpanded:false,authority:'Technical correction within owner-authorized rollback-only rehearsal; no permanent-write approval.'};
  return result;
}

export function loadRevisedCorroboratedWrite(root=process.cwd()) {
  const bytes=readFileSync(resolve(root,corroboratedWriteOutput)),original=JSON.parse(bytes);
  check(sha(bytes)===originalHash&&same(original,buildCorroboratedPersonWrite(loadCorroboratedPersonWrite(root))),
    'ORIGINAL_PROPOSAL_DRIFT');
  const schemaBytes=readFileSync(resolve(root,schemaObservationPath));
  const result=reviseCorroboratedWrite(original,JSON.parse(schemaBytes));
  result.sourceFiles=[...result.sourceFiles,
    {path:corroboratedWriteOutput,sha256:sha(bytes)},
    {path:schemaObservationPath,sha256:sha(schemaBytes)},
    {path:'scripts/revise-corroborated-person-write.mjs',sha256:sha(readFileSync(resolve(root,'scripts/revise-corroborated-person-write.mjs')))}
  ].sort((a,b)=>a.path<b.path?-1:a.path>b.path?1:0);
  return result;
}

if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)) {
  check(process.argv.slice(2).every(x=>['--write','--summary'].includes(x)),'UNSUPPORTED_ARGUMENT');
  const result=loadRevisedCorroboratedWrite();
  if(process.argv.includes('--write'))writeFileSync(revisedProposalPath,JSON.stringify(result,null,2)+'\n',{flag:'wx'});
  console.log(JSON.stringify(process.argv.includes('--summary')?{...result.summary,revision:2,correctedNameFields:60}:result,null,2));
}
