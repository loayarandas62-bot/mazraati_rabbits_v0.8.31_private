'use strict';
// dev164: shared synchronization is intentionally disabled.
// This compatibility stub performs no network requests and never reads or writes farm data.
(function(root){
  if(!root)return;
  root.MazraatiSyncGuardDisabled=true;
})(typeof globalThis!=='undefined'?globalThis:null);
