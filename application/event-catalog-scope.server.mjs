// Runtime labels copied only from the two committed publication manifests.
// This is a reviewed partial crosswalk, not all 18 clubs and not an audience
// grant. The authenticated query still has to prove active audience + RLS.
// Provenance/manifest equality is guarded by event-catalog-api.test.mjs.
const editionId='CPS_ENG008_001';
const participants=[
 ['CLB_POLICE_TERO','Police Tero FC'],
 ['CLB_ENG008_001','MUANG LOEI UNITED'],
 ['CLB_ENG008_002','PATTAYA UNITED'],
 ['CLB_ENG008_003','SONGKHLA FC'],
 ['CLB_ENG008_004','Khon Kaen United'],
 ['CLB_ENG008_015','Chiangmai United'],
 ['CLB_ENG008_017','Chainat Hornbill'],
 ['CLB_ENG008_016','Phrae United'],
 ['CLB_ENG008_013','Nakhonpathom United'],
];

export function resolveEventCatalogScope(workspace,providerUrl){
 // Workspace season and public football season are different identifiers.
 // No guessing from their suffixes and no request-supplied edition/club.
 if(workspace?.clubId!=='CLB_POLICE_TERO'||workspace?.seasonId!=='SEA_2026_27')return null;
 const provider=new URL(providerUrl);
 if(provider.origin!=='https://fkfzuvuiqlvioamcnyqe.supabase.co'||provider.pathname!=='/'||
  provider.username||provider.password||provider.search||provider.hash)return null;
 return {editionId,readerClubId:workspace.clubId,season:'2026/27',tournament:226,
  participants:participants.map(([clubId,reportName])=>({editionId,clubId,reportName}))};
}
