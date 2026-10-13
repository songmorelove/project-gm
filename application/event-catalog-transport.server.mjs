import {EVENT_CATALOG_LIMIT,readPublishedEventCatalog,validateEventCatalogScope} from './published-event-catalog.server.mjs';

const fail=()=>{throw Error('Event catalog unavailable');};
const object=value=>value!==null&&typeof value==='object'&&!Array.isArray(value);

// A single PostgREST read: event -> current revision -> unique report link ->
// report, and event -> edition -> the active workspace audience. Do not split
// these into requests that can straddle a correction/publication transaction.
// No !inner on children: a hidden/malformed child must not silently drop an event.
export function eventCatalogPath(scope){
 validateEventCatalogScope(scope);
 const query=new URLSearchParams({
  select:'id,edition_id,provider_namespace,provider_event_key,home_club_id,away_club_id,published,review_reference,evidence_sha256,'+
   'edition:project_gm_competition_edition_details(edition_id,audiences:project_gm_edition_audiences(edition_id,reader_club_id,active)),'+
   'current_revisions:project_gm_competition_event_revisions(event_id,revision,published,local_date,kickoff_at,venue_name,status,home_score,away_score,content_sha256,'+
   'report_link:project_gm_event_report_links(event_id,event_revision,source_reference,report_revision,'+
   'report:project_gm_public_match_revisions(source_reference,revision,reader_club_id,published,report_hash,report)))',
  edition_id:'eq.'+scope.editionId,published:'eq.true',order:'id.asc',limit:String(EVENT_CATALOG_LIMIT+1),
  'edition.audiences.reader_club_id':'eq.'+scope.readerClubId,'edition.audiences.active':'eq.true',
  'edition.audiences.limit':'2','current_revisions.published':'eq.true','current_revisions.limit':'2',
  'current_revisions.report_link.report.reader_club_id':'eq.'+scope.readerClubId,
  'current_revisions.report_link.report.published':'eq.true',
 });
 return '/rest/v1/project_gm_competition_events?'+query;
}

export function readEventCatalogTransport(rows,contentRange,scope){
 validateEventCatalogScope(scope);
 if(!Array.isArray(rows)||rows.length>EVENT_CATALOG_LIMIT||contentRange!==(rows.length?`0-${rows.length-1}/${rows.length}`:'*/0'))fail();
 // No root means no readable events. We cannot infer an audience grant,
 // withdrawals, complete season coverage, or permission to erase the snapshot.
 if(!rows.length)return {status:'unavailable',editionId:scope.editionId,readerClubId:scope.readerClubId,readableEventCount:0,events:[]};
 let audience;
 const events=rows.map(row=>{
  if(!object(row)||!object(row.edition)||row.edition.edition_id!==scope.editionId||
   !Array.isArray(row.edition.audiences)||row.edition.audiences.length!==1||
   !Array.isArray(row.current_revisions)||row.current_revisions.length!==1)fail();
  const a=row.edition.audiences[0],revision=row.current_revisions[0];
  if(!object(a)||a.edition_id!==scope.editionId||a.reader_club_id!==scope.readerClubId||a.active!==true||!object(revision))fail();
  // The composite UNIQUE(event_id,event_revision) makes this a one-to-one
  // embed, not a list. Only explicit null means no readable link.
  const link=revision.report_link;
  if(link!==null&&!object(link))fail();
  audience=a;
  return {...row,report_links:link===null?[]:[link]};
 });
 return {status:'available',...readPublishedEventCatalog({audience,events},contentRange,scope)};
}

// Server-only dependency seam. The caller must authenticate fixtures:read,
// supply its existing user-token headers and bounded request function. No
// credentials/environment lookup, implicit retry, archive fallback or writes.
export async function fetchEventCatalog({providerUrl,headers,scope,request}){
 try{
  const expected=structuredClone(scope),path=eventCatalogPath(expected);
  if(typeof request!=='function'||typeof headers?.Authorization!=='string'||!headers.Authorization.startsWith('Bearer ')||
   !headers.Authorization.slice(7).trim()||typeof headers?.apikey!=='string'||!headers.apikey.trim())fail();
  const base=new URL(providerUrl);
  if(base.protocol!=='https:'||base.username||base.password||base.pathname!=='/'||base.search||base.hash)fail();
  const result=await request(base.origin+path,{method:'GET',headers:{Authorization:headers.Authorization,apikey:headers.apikey,Prefer:'count=exact'},cache:'no-store',redirect:'error'});
  if(!result.ok)fail();
  return readEventCatalogTransport(await result.json(),result.headers.get('content-range'),expected);
 }catch{fail();}
}
