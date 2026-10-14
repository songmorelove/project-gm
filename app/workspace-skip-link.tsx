"use client";
import {tr} from './i18n';

export function WorkspaceSkipLink() {
  return <a className="gm-skip-content" href="#gm-main-content" onClick={event => {
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    const workspace = event.currentTarget.ownerDocument.getElementById('gm-main-content');
    if (!workspace) return;
    // The legacy workspace uses the URL hash as its route. A skip link moves
    // keyboard focus only; keep both the selected view and its deep-link context.
    event.preventDefault();
    workspace.focus();
  }}>{tr('Skip to workspace')}</a>;
}
