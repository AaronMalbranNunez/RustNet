const { execFileSync } = require('child_process');
const fs = require('fs');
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

function findSigFiles(dir) {
  const found = [];
  if (!dir || !fs.existsSync(dir)) return found;
  const walk = (cur, depth) => {
    if (depth > 3) return;
    let entries = [];
    try {
      entries = fs.readdirSync(cur, { withFileTypes: true });
    } catch {
      return;
    }
    for (const ent of entries) {
      const full = path.join(cur, ent.name);
      if (ent.isDirectory()) {
        walk(full, depth + 1);
      } else if (ent.isFile() && ent.name.toLowerCase().endsWith('.sig')) {
        found.push(path.relative(dir, full));
      }
    }
  };
  walk(dir, 0);
  return found;
}

function writeDrmBuildInfo(appOutDir, platformName, payload) {
  try {
    const resourcesDir = platformName === 'mac'
      ? path.join(appOutDir, `${payload.productFilename || 'RustNet Browser'}.app`, 'Contents', 'Resources')
      : path.join(appOutDir, 'resources');
    if (fs.existsSync(resourcesDir)) {
      fs.writeFileSync(
        path.join(resourcesDir, 'drm-build-info.json'),
        JSON.stringify(payload, null, 2),
        'utf8'
      );
    }
  } catch (err) {
    console.warn('[VMP] No se pudo escribir drm-build-info.json:', err?.message || err);
  }
}

function runVmpSign(context, stage) {
  const platformName = context.packager?.platform?.name || process.platform;
  const productFilename = context.packager?.appInfo?.productFilename || 'RustNet Browser';
  const ecsTag = process.env.ECS_TAG || '';
  const useEcs = process.env.USE_ECS === 'true' || Boolean(ecsTag);
  const hasEnvCreds = Boolean(process.env.EVS_ACCOUNT_NAME && process.env.EVS_PASSWD);
  const forceSign = process.env.RUSTNET_SIGN_VMP === '1' || hasEnvCreds;

  // Check if we should handle this platform in this lifecycle hook:
  // - macOS MUST be VMP-signed in afterPack (before Apple code signing).
  // - Windows MUST be VMP-signed in afterSign (after rcedit/Authenticode so VMP isn't invalidated).
  if (stage === 'afterPack' && platformName !== 'mac') {
    return;
  }
  if (stage === 'afterSign' && platformName !== 'windows') {
    return;
  }

  let targetPath = context.appOutDir;
  if (platformName === 'mac') {
    targetPath = path.join(context.appOutDir, `${productFilename}.app`);
  }

  const baseInfo = {
    ecsTag,
    isEcs: useEcs,
    vmpSigned: false,
    sigFiles: [],
    vmpError: '',
    stage,
    productFilename,
    builtAt: new Date().toISOString(),
  };

  if (!hasEnvCreds && process.env.RUSTNET_SIGN_VMP !== '1') {
    console.log('[VMP] EVS_ACCOUNT_NAME / EVS_PASSWD no configurados; omitiendo firma VMP de producción.');
    baseInfo.vmpError = 'EVS_ACCOUNT_NAME / EVS_PASSWD no configurados en el build.';
    writeDrmBuildInfo(context.appOutDir, platformName, baseInfo);
    return;
  }

  const pythonCmd = findPython();
  if (!pythonCmd) {
    const msg = 'Python no encontrado; no se pudo ejecutar castlabs_evs.vmp sign-pkg.';
    console.error(`[VMP] ${msg}`);
    baseInfo.vmpError = msg;
    writeDrmBuildInfo(context.appOutDir, platformName, baseInfo);
    if (forceSign) throw new Error(msg);
    return;
  }

  if (!useEcs && process.env.RUSTNET_ALLOW_STOCK_ELECTRON !== '1') {
    const msg = 'No se instaló castLabs ECS (+wvcus); abortando firma VMP para evitar generar un ejecutable sin Widevine.';
    console.error(`[VMP] ${msg}`);
    baseInfo.vmpError = msg;
    writeDrmBuildInfo(context.appOutDir, platformName, baseInfo);
    throw new Error(msg);
  }

  console.log(`[VMP] (${stage}) Firmando paquete con castlabs_evs para DRM Widevine: ${targetPath}`);
  try {
    execFileSync(
      pythonCmd,
      ['-m', 'castlabs_evs.vmp', 'sign-pkg', '--persistent', targetPath],
      {
        stdio: 'inherit',
        env: {
          ...process.env,
          EVS_NO_ASK: '1',
        },
      }
    );

    const sigFiles = findSigFiles(targetPath);
    if (sigFiles.length === 0) {
      throw new Error('castlabs_evs.vmp terminó sin generar ningún archivo .sig de firma VMP.');
    }

    console.log(`[VMP] Firma VMP completada correctamente. Archivos .sig: ${sigFiles.join(', ')}`);
    baseInfo.vmpSigned = true;
    baseInfo.sigFiles = sigFiles;
    writeDrmBuildInfo(context.appOutDir, platformName, baseInfo);
  } catch (err) {
    const msg = err?.message || String(err);
    console.error(`[VMP] Error al firmar con castlabs_evs: ${msg}`);
    baseInfo.vmpError = msg;
    writeDrmBuildInfo(context.appOutDir, platformName, baseInfo);
    if (forceSign) {
      throw err;
    }
  }
}

module.exports = async function afterPack(context) {
  runVmpSign(context, 'afterPack');
};
module.exports.runVmpSign = runVmpSign;
