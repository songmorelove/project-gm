// UX-002: a single product map for desktop, mobile and route ownership.
export const productModules = [
 {id:'home',label:'Home',href:'/home',dev:true},
 {id:'squad',label:'Squad',href:'/#squad'},
 {id:'tactics',label:'Tactics',href:'/tactics'},
 {id:'opposition',label:'Opposition Report',href:'/#opposition'},
 {id:'planner',label:'Squad Planner',href:'/squad-planner'},
 {id:'staff',label:'Staff',href:'/staff',dev:true},
 {id:'training',label:'Training',href:'/training'},
 {id:'medical',label:'Medical Center',href:'/medical',dev:true},
 {id:'schedule',label:'Schedule',href:'/#calendar'},
 {id:'competitions',label:'Competitions',href:'/#competitions'},
 {id:'scouting',label:'Scouting',href:'/scouting'},
 {id:'recruitment',label:'Recruitment',href:'/scouting?view=Pipeline'},
 {id:'finances',label:'Finances',href:'/finances',dev:true},
 {id:'development',label:'Development Center',href:'/development',dev:true},
 {id:'data',label:'Data status',href:'/data-status'},
 {id:'plan',label:'90-day plan',href:'/plan'},
] as const;
export type ProductModuleId=typeof productModules[number]['id'];
type NavigationGroup={label:string;/** Short label for the phone tab bar. */short?:string;primary:ProductModuleId;members:readonly ProductModuleId[]};
// Presentation navigation only: parked URLs, permissions and domain data stay unchanged.
export const navigationGroups:readonly NavigationGroup[]=[
 {label:'Squad',primary:'squad',members:['squad']},
 {label:'Tactics',primary:'tactics',members:['tactics']},
 {label:'Opposition Report',short:'Opponent',primary:'opposition',members:['opposition']},
 {label:'Matchday',primary:'schedule',members:['schedule','competitions']},
 {label:'Data status',primary:'data',members:['data']},
 {label:'90-day plan',primary:'plan',members:['plan']},
];
const parkedNavigationGroups:readonly NavigationGroup[]=[
 {label:'Home',primary:'home',members:['home']},
 {label:'Recruitment',primary:'recruitment',members:['planner','scouting','recruitment']},
 {label:'Performance',primary:'training',members:['training','medical','development']},
 {label:'Club',primary:'staff',members:['staff','finances']},
];
export function navigationGroupForModule(current:ProductModuleId):NavigationGroup {
 return navigationGroups.find(g=>g.members.includes(current))
  ??parkedNavigationGroups.find(g=>g.members.includes(current))
  ??{label:productModules.find(m=>m.id===current)?.label??current,primary:current,members:[current]};
}
export function usesMatchdayHubNavigation(location:string):boolean {
 const u=new URL(location||'/', 'http://local.invalid');
 return u.pathname==='/'&&['#calendar','#fixtures','#competitions'].includes(u.hash);
}
export function activeProductModule(location:string):ProductModuleId {
 const u=new URL(location||'/', 'http://local.invalid');
 if(u.pathname==='/squad-planner'||u.hash==='#squad-planner'||u.hash==='#squad-depth')return 'planner';
 if(u.pathname==='/scouting')return u.searchParams.get('view')==='Pipeline'||u.searchParams.get('view')==='Recruitment'?'recruitment':'scouting';
 if(u.pathname==='/opponents'||u.hash==='#opposition')return 'opposition';
 if(u.pathname.startsWith('/matches/')||u.pathname.startsWith('/schedule')||['#calendar','#fixtures'].includes(u.hash))return 'schedule';
 if(u.hash==='#competitions')return 'competitions';
 if(u.hash==='#tactics')return 'tactics';
 return productModules.find(m=>m.href===u.pathname)?.id??'squad';
}
export const futureModules={
 home:{title:'Home',purpose:'Future Football Department overview and command centre. Club information may become part of Home.'},
 staff:{title:'Staff',purpose:'Future football-department staff structure and personnel workspace.'},
 medical:{title:'Medical Center',purpose:'Future availability, medical and rehabilitation workspace.'},
 finances:{title:'Finances',purpose:'Future football-department financial planning and budget context. Payroll and accounting are not included.'},
 development:{title:'Development Center',purpose:'Future youth and player development and progression workspace.'},
 'match-reports':{title:'Match Reports',purpose:'Future post-match reporting within Schedule. Match preparation and opponent reports remain separate existing capabilities.'},
};
