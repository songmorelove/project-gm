import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {reviewBilingualMatch} from '../application/bilingual-match-review.mjs';
import {match35Identities} from '../application/reviewed-match-identities.mjs';
export function loadIdentityPublicationEvidence(){
 const root=new URL('../data-staging/thai-league-2/2026-27/',import.meta.url);
 const load=p=>JSON.parse(readFileSync(new URL(p,root)));
 const report=load('round4-card-1/report.json'),english=load('round4-card-1/identity-observations.json'),local=load('round4-card-1/identity-observations-th.json');
 for(const doc of [english,local])if(createHash('sha256').update(readFileSync(new URL('round4-card-1/'+doc.document,root))).digest('hex')!==doc.sha256)throw Error('DOCUMENT_BYTES_CHANGED');
 const reviewed=reviewBilingualMatch({report,english,local,rosters:{home:load('pattaya-players.json'),away:load('phrae-players.json')}});
 return {report,english,local,reviewed,manifest:load('round4-card-1/reviewed-identity-delta.json'),existingBindings:match35Identities};
}
