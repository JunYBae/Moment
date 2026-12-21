const CHECK_INTERVAL = 6 * 60 * 60 * 1000;

function startUpdates(updater, dialog, prepareQuit) {
  let busy = false;
  let stopped = false;
  updater.autoDownload = false;
  updater.autoInstallOnAppQuit = false;
  const reportError = (error) => console.warn('Update failed', error.code || error.name);
  updater.on('error', reportError);

  async function check() {
    if (busy || stopped) return;
    busy = true;
    try {
      const result = await updater.checkForUpdates();
      if (!result?.isUpdateAvailable || stopped) return;
      await updater.downloadUpdate();
      if (stopped) return;
      const { response } = await dialog.showMessageBox({
        type: 'info',
        title: 'Moment 업데이트',
        message: `Moment ${result.updateInfo.version} 설치 준비가 끝났습니다.`,
        detail: '지금 재시작하면 업데이트가 설치됩니다.',
        buttons: ['재시작 및 설치', '나중에'],
        defaultId: 1,
        cancelId: 1,
      });
      if (response === 0 && !stopped) {
        prepareQuit();
        updater.quitAndInstall(false, true);
      }
    } catch (error) {
      reportError(error);
    } finally {
      busy = false;
    }
  }

  const timer = setInterval(check, CHECK_INTERVAL);
  void check();
  return () => {
    stopped = true;
    clearInterval(timer);
  };
}

module.exports = { startUpdates };
