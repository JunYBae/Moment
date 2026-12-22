const {stat,realpath}=require('node:fs/promises');
const {validTarget}=require('../renderer/features/shortcuts/shortcuts.mjs');

async function inspect(target) {
  if (!validTarget('folder',target)) return null;
  try {
    const info=await stat(target);
    const type=info.isDirectory() ? 'folder' : info.isFile() ? 'file' : null;
    return validTarget(type,target) && validTarget(type,await realpath(target)) ? {type,target} : null;
  } catch { return null; }
}

async function launch(shell,type,target,reveal=false) {
  if (!validTarget(type,target)) return false;
  try {
    if (type==='url') {
      await shell.openExternal(new URL(target).href);
      return true;
    }
    if ((await inspect(target))?.type!==type) return false;
    if (reveal) {
      shell.showItemInFolder(target);
      return true;
    }
    return !(await shell.openPath(target));
  } catch { return false; }
}

module.exports={inspect,launch};
