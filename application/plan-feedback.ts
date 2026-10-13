/** Recovery wording must not tell coaches to reload and lose an unsaved draft. */
export function planSaveFailure(status:number):string {
 if(status===409)return 'This plan changed elsewhere. Your draft is still in this editor. Save a copy, or Refresh library and open the saved version.';
 if(status===401||status===403)return 'Saving is not permitted for this session. Your draft is still in this editor; it has not been saved.';
 if(status===400)return 'Could not save this plan. Check the plan name and selections. Your draft is still in this editor.';
 return 'Could not confirm the save. Your draft is still in this editor. Check Plans before retrying.';
}

export function planLoadFailure(status:number):string {
 return status===401||status===403
  ?'Plans are not available for this session. Check your club access.'
  :'Could not load saved plans. Refresh library to try again; your current work is unchanged.';
}
