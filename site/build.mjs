import { spawnSync } from 'node:child_process';
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

process.chdir(fileURLToPath(new URL('../', import.meta.url)));
const modules = JSON.parse(readFileSync('modules.json', 'utf8'));
const titles = JSON.parse(readFileSync('lessons.json', 'utf8'));
const lessons = modules.flatMap(module => module.lessons);
if (lessons.length !== new Set(lessons).size) {
  throw new Error('Each lesson in modules.json must appear only once.');
}
for (const lesson of lessons) {
  if (!/^Lecture\d+_[\w -]+$/.test(lesson) || !Object.hasOwn(titles, lesson) || !existsSync(lesson + '.tex')) {
    throw new Error('Missing or invalid lesson title or LaTeX file for ' + lesson);
  }
}
for (const lesson of Object.keys(titles)) {
  if (!lessons.includes(lesson)) throw new Error('Lesson has no module: ' + lesson);
}

const slug = lesson => lesson.toLowerCase().replace(/[_ ]+/g, '-');
if (new Set(lessons.map(slug)).size !== lessons.length) {
  throw new Error('Lesson filenames must generate unique URLs.');
}
const escape = value => value.replace(/[&<>"']/g, char => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
})[char]);
const lectureNumber = lesson => lesson.match(/^Lecture(\d+)/)[1];

function navigation(currentLesson, prefix) {
  return modules.map(({ title, lessons }, index) => `
    <details id="module-${index + 1}"${lessons.includes(currentLesson) ? ' open' : ''}>
      <summary><span><small>Module ${index + 1}</small>${escape(title)}</span></summary>
      <ul>${lessons.map(lesson => `
        <li><a href="${prefix}lessons/${slug(lesson)}.html"${lesson === currentLesson ? ' aria-current="page"' : ''}>
          <small>Lecture ${lectureNumber(lesson)}</small>${escape(titles[lesson])}
        </a></li>`).join('')}
      </ul>
    </details>`).join('');
}

function page(title, prefix, content) {
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${escape(title)} | Math 131</title>
  <link rel="stylesheet" href="${prefix}style.css">
</head>
<body>
  <a class="skip" href="#main">Skip to content</a>
  <header><div class="bar"><a class="brand" href="${prefix}index.html">Math 131</a>
    <a href="${prefix}index.html#modules">Modules</a></div></header>
  ${content}
</body>
</html>
`;
}

const output = '_site';
const preview = process.argv.includes('--existing-pdfs');
mkdirSync(output + '/lessons', { recursive: true });
mkdirSync(output + '/notes', { recursive: true });
const work = preview ? null : mkdtempSync(join(tmpdir(), 'math131-'));
try {
  for (const lesson of lessons) {
    const filename = slug(lesson);
    let pdfFile = lesson + '.pdf';
    if (work) {
      const args = [
        '-no-shell-escape', '-interaction=nonstopmode', '-halt-on-error', '-file-line-error',
        '-output-directory=' + work, '-jobname=' + filename, lesson + '.tex'
      ];
      console.log('Compiling ' + lesson + '.tex');
      for (let pass = 0; pass < 2; pass++) {
        const result = spawnSync('pdflatex', args, { encoding: 'utf8' });
        if (result.error) throw result.error;
        if (result.status !== 0) {
          console.error(result.stdout, result.stderr);
          throw new Error('LaTeX compilation failed for ' + lesson);
        }
      }
      pdfFile = join(work, filename + '.pdf');
    }
    copyFileSync(pdfFile, `${output}/notes/${filename}.pdf`);
    copyFileSync(lesson + '.tex', `${output}/notes/${filename}.tex`);
  }
} finally {
  if (work) rmSync(work, { recursive: true, force: true });
}

copyFileSync('site/style.css', output + '/style.css');
writeFileSync(output + '/index.html', page('Course modules', '', `
  <main class="home" id="main">
    <h1>Probability and Mathematical Statistics I </h1>
    <p class="intro">Math 131 lecture notes · University of the Pacific</p>
    <h2 id="modules">Course modules</h2>
    <nav class="modules" aria-label="Course modules">${navigation(null, '')}</nav>
  </main>`));

for (const [index, lesson] of lessons.entries()) {
  const filename = slug(lesson);
  const moduleIndex = modules.findIndex(module => module.lessons.includes(lesson));
  const title = titles[lesson];
  const pdf = `../notes/${filename}.pdf`;
  const previous = lessons[index - 1];
  const next = lessons[index + 1];
  writeFileSync(`${output}/lessons/${filename}.html`, page(title, '../', `
    <div class="layout">
      <main id="main">
        <p class="context"><a href="../index.html#module-${moduleIndex + 1}">Module ${moduleIndex + 1}</a> / Lecture ${lectureNumber(lesson)}</p>
        <h1>${escape(title)}</h1>
        <div class="actions">
          <a href="${pdf}">Open PDF</a>
          <a href="../notes/${filename}.tex" download>Download LaTeX</a>
        </div>
        <object class="notes" data="${pdf}" type="application/pdf" aria-label="${escape(title)} lecture notes">
          <p><a href="${pdf}">Read the lecture notes (PDF)</a></p>
        </object>
        <nav class="adjacent" aria-label="Adjacent lessons">
          ${previous ? `<a href="${slug(previous)}.html"><small>Previous lesson</small>${escape(titles[previous])}</a>` : ''}
          ${next ? `<a href="${slug(next)}.html"><small>Next lesson</small>${escape(titles[next])}</a>` : ''}
        </nav>
      </main>
      <aside><nav aria-label="Course modules"><h2>Modules</h2>${navigation(lesson, '../')}</nav></aside>
    </div>`));
}
console.log(`Built ${lessons.length} lesson pages in ${modules.length} modules.`);
