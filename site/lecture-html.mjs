import { spawnSync } from 'node:child_process';
import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { basename, extname, join, resolve, sep } from 'node:path';

export function runTool(command, args, input) {
  const result = spawnSync(command, args, { encoding: 'utf8', input, maxBuffer: 16 * 1024 * 1024 });
  if (result.error) throw result.error;
  if (result.status !== 0) {
    throw new Error(`${command} failed (exit ${result.status}):\n${result.stdout}\n${result.stderr}`);
  }
  if (result.stderr.trim()) console.error(result.stderr.trim());
  return result.stdout;
}

export const latexOptions = ['-no-shell-escape', '-interaction=nonstopmode', '-halt-on-error', '-file-line-error'];

function readLatex(path) {
  const bytes = readFileSync(path);
  // Older course notes declare Latin-1. New notes may be saved as UTF-8.
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
  } catch {
    return bytes.toString('latin1');
  }
}

export function renderLecture(sourcePath, slug, work, output) {
  const source = readLatex(sourcePath).replace(/^\\usepackage\[latin1\]\{inputenc\}[^\S\n]*\n/gm, '');
  const bodyStart = source.indexOf('\\begin{document}');
  if (bodyStart === -1) throw new Error(`No document body in ${sourcePath}`);
  const preamble = source.slice(0, bodyStart);
  let body = source.slice(bodyStart);
  body = body.replace(/^(\\begin\{document\})\s*\\begin\{center\}([\s\S]*?)\\end\{center\}/,
    (block, start, title) => /Math\s+131\b/i.test(title) ? start : block);

  const assets = resolve(output, 'assets', slug);
  mkdirSync(assets, { recursive: true });
  let diagramNumber = 0;
  // Leave comments and verbatim blocks for Pandoc. Render each actual TikZ picture with TeX.
  body = body.replace(/\\%|%[^\n]*|\\begin\{verbatim\*?\}[\s\S]*?\\end\{verbatim\*?\}|\\begin\{tikzpicture\}[\s\S]*?\\end\{tikzpicture\}/g,
    block => {
      if (!block.startsWith('\\begin{tikzpicture}')) return block;
      const name = `${slug}-diagram-${++diagramNumber}`;
      const tex = join(work, name + '.tex');
      const diagramPreamble = preamble.replace(/^\\documentclass(?:\[[^\]]*\])?\{[^}]+\}/,
        '\\documentclass[border=8pt]{standalone}');
      writeFileSync(tex, `${diagramPreamble}\\begin{document}\n${block}\n\\end{document}\n`);
      runTool('pdflatex', [...latexOptions, '-output-directory=' + work, tex]);
      runTool('dvisvgm', ['--verbosity=0', '--pdf', '--no-fonts', '--output=' + join(assets, name + '.svg'), join(work, name + '.pdf')]);
      return `\\includegraphics{${name}.svg}`;
    });

  let html = runTool('pandoc', [
    '--from=latex', '--to=html5', '--mathml', '--section-divs', '--shift-heading-level-by=1',
    '--lua-filter=site/lecture-math.lua'
  ], preamble + body);
  if (!html.includes('<p>')) throw new Error(`Pandoc produced no lecture text for ${sourcePath}`);
  if (/<span class="math (?:inline|display)"/.test(html)) {
    throw new Error(`Pandoc could not render some equations in ${sourcePath}. Check the warnings above.`);
  }

  html = html.replace(/<img\b[^>]*>/g, image => {
    const src = image.match(/\bsrc="([^"]+)"/)?.[1];
    if (!src || /^[a-z][a-z\d+.-]*:/i.test(src)) return image;
    const path = decodeURIComponent(src.replaceAll('&amp;', '&'));
    const original = resolve(path);
    if (!original.startsWith(process.cwd() + sep)) throw new Error(`Figure outside the course folder: ${path}`);
    let name = basename(path);
    if (!name.startsWith(slug + '-diagram-') || !existsSync(join(assets, name))) {
      if (extname(name).toLowerCase() === '.pdf') {
        name += '.svg';
        runTool('dvisvgm', ['--pdf', '--no-fonts', '--output=' + join(assets, name), original]);
      } else {
        copyFileSync(original, join(assets, name));
      }
    }
    const diagramAlt = ({
      'lecture6-condprob-diagram-1.svg': 'Venn diagram with event B shaded gray and its intersection with A shaded red.',
      'lecture16-mgfs-diagram-1.svg': 'Flowchart linking distributions, moment generating functions, and moments.'
    })[name];
    return image.replace(`src="${src}"`, `src="../assets/${slug}/${encodeURIComponent(name)}"`)
      .replace('alt="image"', `alt="${diagramAlt ?? (name.includes('-diagram-') ? 'Diagram' : 'Figure')}"`);
  });

  // Pandoc preserves equation labels inside MathML annotations but does not link them.
  // Use the numbers assigned by the original PDF compile.
  const compiledAux = join(work, slug + '.aux');
  const sourceAux = sourcePath.replace(/\.tex$/, '.aux');
  const auxPath = existsSync(compiledAux) ? compiledAux : sourceAux;
  const aux = existsSync(auxPath) ? readFileSync(auxPath, 'latin1') : '';
  const labels = new Map([...aux.matchAll(/\\newlabel\{([\w:.-]+)\}\{\{([\d.]+)\}/g)]
    .map(([, id, number]) => [id, number]));
  html = html.replace(/<math display="block"[\s\S]*?<\/math>/g, math => {
    const id = math.match(/\\label\{([\w:.-]+)\}/)?.[1];
    if (!id || !labels.has(id)) return math;
    return `<span class="numbered-equation" id="${id}">${math}<span>(${labels.get(id)})</span></span>`;
  });
  html = html.replace(/(<a href="#([\w:.-]+)" data-reference-type="eqref"[^>]*>)\[[^\]]+\](<\/a>)/g,
    (link, start, id, end) => labels.has(id) ? `${start}(${labels.get(id)})${end}` : link);
  html = html.replace(/<table\b[\s\S]*?<\/table>/g, table => `<div class="table-scroll">${table}</div>`);

  const sections = [...html.matchAll(/<section id="([^"]+)"[^>]*>\s*<h2[^>]*>([\s\S]*?)<\/h2>/g)]
    .map(([, id, heading]) => ({ id, heading: heading.replace(/<a\b[^>]*>|<\/a>/g, '') }));
  return { html, sections };
}
