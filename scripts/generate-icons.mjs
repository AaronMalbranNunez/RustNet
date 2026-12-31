import fs from 'fs';
import path from 'path';
import { Jimp } from 'jimp';
import pngToIco from 'png-to-ico';

const SOURCE_CANDIDATES = [
  'public/assets/aistudio/Gemini_Generated_Image_77ce0cf8cfabf227_89d23581.jpeg',
  'public/pwa-512x512.png',
  'src-tauri/icons/icon.png',
  'build/icon.png',
];

async function main() {
  const srcPath = SOURCE_CANDIDATES.find((p) => fs.existsSync(p));
  if (!srcPath) {
    throw new Error(`No se encontró imagen fuente del logo (${SOURCE_CANDIDATES.join(', ')})`);
  }

  fs.mkdirSync('public', { recursive: true });
  fs.mkdirSync(path.join('src-tauri', 'icons'), { recursive: true });

  const base = await Jimp.read(srcPath);

  // PNGs for PWA, web, Android
  await base.clone().resize({ w: 512, h: 512 }).write('public/pwa-512x512.png');
  await base.clone().resize({ w: 512, h: 512 }).write('public/pwa-maskable-512x512.png');
  await base.clone().resize({ w: 192, h: 192 }).write('public/pwa-192x192.png');
  await base.clone().resize({ w: 180, h: 180 }).write('public/apple-touch-icon.png');
  await base.clone().resize({ w: 512, h: 512 }).write('public/icon.png');

  // PNGs for Tauri v2 desktop bundle & NSIS installer
  await base.clone().resize({ w: 32, h: 32 }).write('src-tauri/icons/32x32.png');
  await base.clone().resize({ w: 128, h: 128 }).write('src-tauri/icons/128x128.png');
  await base.clone().resize({ w: 256, h: 256 }).write('src-tauri/icons/128x128@2x.png');
  await base.clone().resize({ w: 512, h: 512 }).write('src-tauri/icons/icon.png');

  // Valid multi-size Windows ICO (16, 32, 48, 64, 128, 256)
  const pngSizes = [16, 32, 48, 64, 128, 256];
  const pngBuffers = await Promise.all(
    pngSizes.map((size) => base.clone().resize({ w: size, h: size }).getBuffer('image/png'))
  );
  const icoBuffer = await pngToIco(pngBuffers);
  fs.writeFileSync('src-tauri/icons/icon.ico', icoBuffer);
  fs.writeFileSync('public/favicon.ico', icoBuffer);

  console.log(`Icons generated from ${srcPath} -> src-tauri/icons/icon.ico (${icoBuffer.length} bytes), src-tauri/icons/*.png, public/*`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
