import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { latexOptions, renderLecture, runTool } from './lecture-html.mjs';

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
const courseTitle = 'Probability and Mathematical Statistics I';

function moduleNavigation(prefix, currentLesson) {
  return modules.map(({ title, lessons }, index) => `
    <details name="course-module" class="module-menu">
      <summary>Module ${index + 1}</summary>
      <div class="module-menu-panel">
        <a class="module-overview" href="${prefix}modules.html#module-${index + 1}">${escape(title)}</a>
        ${lessonLinks(lessons, prefix, currentLesson)}
      </div>
    </details>`).join('');
}

function lessonLinks(lessons, prefix, currentLesson) {
  return `<ul>${lessons.map(lesson => `
    <li><a href="${prefix}lessons/${slug(lesson)}.html"${lesson === currentLesson ? ' aria-current="page"' : ''}>
      <small>Lecture ${lectureNumber(lesson)}</small>${escape(titles[lesson])}
    </a></li>`).join('')}</ul>`;
}

function page(title, prefix, content, currentPage, currentLesson) {
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${escape(title)} | Math 131</title>
  <link rel="stylesheet" href="${prefix}style.css">
  <script src="${prefix}navigation.js" defer></script>
</head>
<body>
  <a class="skip" href="#main">Skip to content</a>
  <header class="course-header">
    <div class="bar">
      <a class="brand" href="${prefix}index.html">Math 131</a>
      <nav class="primary-nav" aria-label="Course">
        <a href="${prefix}index.html"${currentPage === 'home' ? ' aria-current="page"' : ''}>Home</a>
        <a href="${prefix}modules.html"${currentPage === 'modules' ? ' aria-current="page"' : ''}>Modules</a>
      </nav>
    </div>
    <nav class="module-bar" aria-label="Module and lesson menus">${moduleNavigation(prefix, currentLesson)}</nav>
  </header>
  ${content}
</body>
</html>
`;
}

function fencedCode(text, language = '') {
  const longestTildes = Math.max(3, ...Array.from(text.matchAll(/~+/g), match => match[0].length));
  const fence = '~'.repeat(longestTildes + 1);
  return `${fence}${language}\n${text}\n${fence}`;
}

function renderHome(output) {
  const source = readFileSync('home_page.py', 'utf8');
  const cells = [];
  let position = 0;
  const markdownCells = source.matchAll(/^(?:"""([\s\S]*?)"""|'''([\s\S]*?)''')(?=[ \t\r]*$)/gm);
  for (const match of markdownCells) {
    if (cells.length) {
      const code = source.slice(position, match.index).trim();
      if (code) cells.push({ code });
    }
    let markdown = (match[1] ?? match[2]).trim();
    if (!cells.length) {
      const heading = markdown.search(/^#{1,6}\s/m);
      if (heading === -1) throw new Error('Start the homepage introduction in home_page.py with a Markdown heading.');
      // Skip the Colab export metadata above the introduction.
      markdown = markdown.slice(heading);
    }
    cells.push({ markdown });
    position = match.index + match[0].length;
  }
  if (!cells.length) throw new Error('No homepage text found in home_page.py.');
  const finalCode = source.slice(position).trim();
  if (finalCode) cells.push({ code: finalCode });

  const codeCells = cells.filter(cell => cell.code).map(cell => cell.code);
  const results = JSON.parse(runTool('python', ['-X', 'utf8', 'site/run-home.py', join(output, 'home-output')],
    JSON.stringify(codeCells)));
  let codeIndex = 0;
  const markdown = cells.map(cell => {
    if (cell.markdown !== undefined) return cell.markdown;
    const outputs = results[codeIndex++];
    const code = fencedCode(cell.code, 'python');
    if (!outputs.length) return code;
    const rendered = outputs.map(item => {
      if (item.text !== undefined) return fencedCode(item.text);
      const description = item.description.replace(/[\\\[\]*_$`<>]/g, '\\$&').replace(/\s+/g, ' ');
      return `![${description}](home-output/${item.figure})`;
    });
    return [code, '::: {.python-output}', '**Output**', ...rendered, ':::'].join('\n\n');
  });
  const html = runTool('pandoc', ['--from=markdown-raw_html', '--to=html5', '--mathml', '--no-highlight'],
    markdown.join('\n\n'));
  return html.replace(/<div id="farkle-interactive">\s*<\/div>/, () => readFileSync('site/farkle.html', 'utf8'));
}

const output = '_site';
const preview = process.argv.includes('--existing-pdfs');
const homepage = renderHome(output);
mkdirSync(output + '/lessons', { recursive: true });
mkdirSync(output + '/notes', { recursive: true });
const work = mkdtempSync(join(tmpdir(), 'math131-'));
const readings = new Map();
try {
  for (const lesson of lessons) {
    const filename = slug(lesson);
    const sourcePath = lesson + '.tex';
    let pdfFile = lesson + '.pdf';
    console.log('Building ' + sourcePath);
    if (!preview) {
      const args = [
        ...latexOptions, '-output-directory=' + work, '-jobname=' + filename, sourcePath
      ];
      for (let pass = 0; pass < 2; pass++) runTool('pdflatex', args);
      pdfFile = join(work, filename + '.pdf');
    }
    copyFileSync(pdfFile, `${output}/notes/${filename}.pdf`);
    copyFileSync(sourcePath, `${output}/notes/${filename}.tex`);
    readings.set(lesson, renderLecture(sourcePath, filename, work, output));
  }
} finally {
  rmSync(work, { recursive: true, force: true });
}

copyFileSync('site/style.css', output + '/style.css');
copyFileSync('site/navigation.js', output + '/navigation.js');
copyFileSync('site/farkle.js', output + '/farkle.js');
writeFileSync(output + '/index.html', page(courseTitle, '', `
  <main class="home" id="main">
    <h1>${escape(courseTitle)}</h1>
    <p class="intro">Math 131 lecture notes · University of the Pacific</p>
    <p><a class="browse-modules" href="modules.html">Browse course modules</a></p>
    <article class="lecture-body" aria-label="Course introduction">${homepage}</article>
  </main>`, 'home'));

writeFileSync(output + '/modules.html', page('Course modules', '', `
  <main class="home" id="main">
    <h1>Course modules</h1>
    <div class="modules" id="modules">${modules.map(({ title, lessons }, index) => `
      <details id="module-${index + 1}">
        <summary><span><small>Module ${index + 1}</small>${escape(title)}</span></summary>
        ${lessonLinks(lessons, '')}
      </details>`).join('')}
    </div>
  </main>`, 'modules'));

for (const [index, lesson] of lessons.entries()) {
  const filename = slug(lesson);
  const moduleIndex = modules.findIndex(module => module.lessons.includes(lesson));
  const title = titles[lesson];
  const pdf = `../notes/${filename}.pdf`;
  const previous = lessons[index - 1];
  const next = lessons[index + 1];
  const reading = readings.get(lesson);
  writeFileSync(`${output}/lessons/${filename}.html`, page(title, '../', `
    <div class="layout">
      <main id="main">
        <p class="context"><a href="../modules.html#module-${moduleIndex + 1}">Module ${moduleIndex + 1}</a> / Lecture ${lectureNumber(lesson)}</p>
        <h1>${escape(title)}</h1>
        <div class="actions">
          <a href="${pdf}" download>Download PDF</a>
          <a href="../notes/${filename}.tex" download="${escape(lesson)}.tex">Download LaTeX</a>
        </div>
        <article class="lecture-body" aria-label="Lecture notes">${reading.html}</article>
        <nav class="adjacent" aria-label="Adjacent lessons">
          ${previous ? `<a href="${slug(previous)}.html"><small>Previous lesson</small>${escape(titles[previous])}</a>` : ''}
          ${next ? `<a href="${slug(next)}.html"><small>Next lesson</small>${escape(titles[next])}</a>` : ''}
        </nav>
      </main>
      ${reading.sections.length ? `<aside><nav class="contents" aria-label="On this page">
          <h2>On this page</h2>
          <ul>${reading.sections.map(({ id, heading }) => `<li><a href="#${id}">${heading}</a></li>`).join('')}</ul>
        </nav></aside>` : ''}
    </div>`, 'lesson', lesson));
}
console.log(`Built ${lessons.length} lesson pages in ${modules.length} modules.`);
