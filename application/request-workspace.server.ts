import { ACTIVE_CLUB_COOKIE } from './club-context';
export function requestWorkspaceOptions(request: {cookies:{get(name:string):{value:string}|undefined};headers:Headers}) {
  return {selectedWorkspace:request.cookies.get(ACTIVE_CLUB_COOKIE)?.value,renderedWorkspace:request.headers.get('X-Project-GM-Workspace')??undefined};
}
