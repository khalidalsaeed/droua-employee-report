// يبني صفحة HTML واحدة مستقلة (React مضمّن، بلا خادم) من ملفات src/.
// الاستخدام:  npm i --no-save esbuild react@18.3.1 react-dom@18.3.1 && node prototypes/payment-templates/build.mjs
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const esbuild = await import(process.env.ESBUILD_PATH || 'esbuild');
const nodePaths = process.env.NODE_PATH ? process.env.NODE_PATH.split(':') : [];

const result = await esbuild.build({
  entryPoints: [join(here, 'src/app.jsx')],
  bundle: true,
  minify: true,
  format: 'iife',
  target: ['es2020'],
  jsx: 'transform',
  define: { 'process.env.NODE_ENV': '"production"' },
  nodePaths,
  write: false,
  legalComments: 'none',
});
const js = result.outputFiles[0].text.replace(/<\/script/gi, '<\\/script');
// خط الشعار «ذروة الصعود» — نفس خط المنصة (Thmanyah Serif Display) مضمَّنًا كي يعمل الملف بلا خادم.
const logoFont = readFileSync(join(here, '../../assets/fonts/thmanyah-serif-display-400.woff2')).toString('base64');
const css = `@font-face{font-family:"Thmanyah Serif Display";font-weight:400;font-display:swap;src:url(data:font/woff2;base64,${logoFont}) format("woff2")}\n` + readFileSync(join(here, 'src/styles.css'), 'utf8');

const html = `<!doctype html>
<html lang="ar" dir="rtl">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>قوالب المدفوعات</title>
<meta name="description" content="نموذج تفاعلي لميزة قوالب المدفوعات ضمن طلب الصرف في منصة ذروة — بيانات تجريبية فقط.">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=IBM+Plex+Sans+Arabic:wght@400;500;600;700&family=IBM+Plex+Mono:wght@500;600&display=swap">
<style>${css}</style>
</head>
<body>
<div id="root"><p style="padding:24px;font-family:system-ui">جارٍ تحميل النموذج التفاعلي…</p></div>
<script>${js}</script>
</body>
</html>
`;
writeFileSync(join(here, 'index.html'), html);
console.log('built index.html', (html.length / 1024).toFixed(0) + 'KB');
