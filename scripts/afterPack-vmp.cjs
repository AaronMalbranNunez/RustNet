const { execFileSync } = require('child_process');
const path = require('path');

function findPython() {
  for (const cmd of process.platform === 'win32' ? ['python', 'py', 'python3'] : ['python3', 'python']) {
    try {
      execFileSync(cmd, ['--version'], { stdio: 'ignore' });
      return cmd;
    } catch {
      // try next candidate
    }
  }
  return null;
}

module.exports = async function afterPack(context) {
  const platformName = context.packager?.platform?.name || process.platform;
  if (platformName !== 'windows' && platformName !== 'mac') {
    return;
  }

  const hasEnvCreds = Boolean(process.env.EVS_ACCOUNT_NAME && process.env.EVS_PASSWD);
  const forceSign = process.env.RUSTNET_SIGN_VMP === '1';
  if (!hasEnvCreds && !forceSign) {
    console.log('[VMP] EVS_ACCOUNT_NAME / EVS_PASSWD no configurados; omitiendo firma VMP de producción.');
    return;
  }

  const pythonCmd = findPython();
  if (!pythonCmd) {
    console.warn('[VMP] Python no encontrado; no se pudo ejecutar castlabs_evs.vmp sign-pkg.');
    if (forceSign) throw new Error('Python es obligatorio para firmar VMP.');
    return;
  }

  let targetPath = context.appOutDir;
  if (platformName === 'mac') {
    const productFilename = context.packager?.appInfo?.productFilename || 'RustNet Browser';
    targetPath = path.join(context.appOutDir, `${productFilename}.app`);
  }

  console.log(`[VMP] Firmando paquete con castlabs_evs para DRM Widevine: ${targetPath}`);
  try {
    execFileSync(pythonCmd, ['-m', 'castlabs_evs.vmp', 'sign-pkg', '--no-ask', targetPath], {
      stdio: 'inherit',
      env: { ...process.env, EVS_NO_ASK: '1' },
    });
    console.log('[VMP] Firma VMP completada correctamente.');
  } catch (err) {
    console.error('[VMP] Error al firmar con castlabs_evs:', err?.message || err);
    if (forceSign) throw err;
  }
};
