# Math 131 lecture site

The site groups the lecture notes into ten expandable modules. Each lesson has a stable URL, an HTML reading view, and links to download the PDF or LaTeX source.

## Update the course

- Edit `home_page.py` to update the homepage. Put prose in unindented triple-quoted Markdown blocks and Python examples between those blocks. Keep the first Markdown heading in the opening block. Each build runs the Python blocks in order and shows their printed output and Matplotlib figures beneath the code. The examples use random draws, so their results can vary between builds.
- Keep the empty `::: {#farkle-interactive}` block in the homepage prose where you want the interactive simulator to appear.
- Edit `courseTitle` near the top of `site/build.mjs` to change the course title above the homepage reading.
- Edit the original `Lecture*.tex` files in this folder. Keep referenced figures available in the repository at the paths used by LaTeX.
- Move or reorder a lesson by cutting and pasting its entry in [modules.json](modules.json). Entries are the LaTeX filenames without `.tex`. Moving a lesson preserves its URL.
- Change a lesson's display title in [lessons.json](lessons.json). To add a lesson, add its `.tex` file, title, and module entry.

The initial list starts at Lecture 2 because no Lecture 1 source was present. It uses Lecture 16 for moment generating functions and includes both Lecture 21 topics as separate lessons. The alternate `Lecture15_MGFs.tex` is outside the published list.

## Preview and publish

With Node.js, Python 3.12 with Matplotlib, `pandoc`, `pdflatex` (from TeX Live or MiKTeX), and `dvisvgm` with PDF support on your PATH, run `node site/build.mjs` from the course folder. Open `_site/index.html` to preview the site. To reuse existing local PDFs while rebuilding the HTML, run `node site/build.mjs --existing-pdfs`. Editing the original LaTeX updates both formats on the next deployment.

For first-time publication, put this project in its own GitHub repository, with the workflow, site files, selected LaTeX sources, and their figure files on the `main` branch. In **Settings → Pages → Build and deployment**, select **GitHub Actions** as the source, then run **Publish Math 131 notes** from the Actions tab or push to `main`. See [GitHub’s Pages setup documentation](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site).

Every push to `main` recompiles the PDFs, converts the notes to HTML with Pandoc and native MathML, and renders TikZ figures as SVG. The site is published only after a successful build. If the build fails, check the workflow log for the lecture and converter error.
