// UX-002: a single product map for desktop, mobile and route ownership.
export const productModules = [
 {id:'home',label:'Home',href:'/home',dev:true},
 {id:'squad',label:'Squad',href:'/#squad'},
 {id:'planner',label:'Squad Planner',href:'/squad-planner'},
 {id:'tactics',label:'Tactics',href:'/tactics'},
 {id:'staff',label:'Staff',href:'/staff',dev:true},
 {id:'training',label:'Training',href:'/training'},
 {id:'medical',label:'Medical Center',href:'/medical',dev:true},
 {id:'schedule',label:'Schedule',href:'/#calendar'},
 {id:'competitions',label:'Competitions',href:'/#competitions'},
 {id:'scouting',label:'Scouting',href:'/scouting'},
 {id:'recruitment',label:'Recruitment',href:'/scouting?view=Pipeline'},
 {id:'finances',label:'Finances',href:'/finances',dev:true},
 {id:'development',label:'Development Center',href:'/development',dev:true},
] as const;
export type ProductModuleId=typeof productModules[number]['id'];
export function activeProductModule(location:string):ProductModuleId {
 const u=new URL(location||'/', 'http://local.invalid');
 if(u.pathname==='/squad-planner'||u.hash==='#squad-planner'||u.hash==='#squad-depth')return 'planner';
 if(u.pathname==='/scouting')return u.searchParams.get('view')==='Pipeline'||u.searchParams.get('view')==='Recruitment'?'recruitment':'scouting';
 if(u.pathname.startsWith('/matches/')||u.pathname==='/opponents'||u.pathname.startsWith('/schedule')||['#calendar','#fixtures'].includes(u.hash))return 'schedule';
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
