# Math 131 lecture site

The site groups the lecture notes into ten expandable modules. Each lesson has a stable URL, an HTML reading view, and links to download the PDF or LaTeX source.

## Update the course

- Open `home_page.ipynb` in JupyterLab to edit the homepage. Use Markdown cells for writing and ordinary Python code cells for examples. Use **Run → Run All Cells** to see the output and plot, then save the notebook, commit it, and push to `main`.
- The site rebuilds the printed output and Matplotlib figures from the code cells on every push. The examples use random draws, so results can vary between the site and a local notebook run.
- Keep the `<!-- farkle-interactive -->` line in a Markdown cell where you want the two browser simulators to appear on the site.
- In JupyterLab, run the final **Interactive Farkle simulations** code cell to preview the same controls inside the notebook. Keep the notebook in the course folder next to `site/` so the cell can load the simulator files. Cells tagged `notebook-only` are for the Jupyter preview.
- Edit `courseTitle` near the top of `site/build.mjs` to change the course title above the homepage reading.
- Edit the original `Lecture*.tex` files in this folder. Keep referenced figures available in the repository at the paths used by LaTeX.
- Move or reorder a lesson by cutting and pasting its entry in [modules.json](modules.json). Entries are the LaTeX filenames without `.tex`. Moving a lesson preserves its URL.
- Change a lesson's display title in [lessons.json](lessons.json). To add a lesson, add its `.tex` file, title, and module entry.

The initial list starts at Lecture 2 because no Lecture 1 source was present. It uses Lecture 16 for moment generating functions and includes both Lecture 21 topics as separate lessons. The alternate `Lecture15_MGFs.tex` is outside the published list.

## Preview and publish

With Node.js, Python 3.12 with Matplotlib, `pandoc`, `pdflatex` (from TeX Live or MiKTeX), and `dvisvgm` with PDF support on your PATH, run `node site/build.mjs` from the course folder. Open `_site/index.html` to preview the site. To reuse existing local PDFs while rebuilding the HTML, run `node site/build.mjs --existing-pdfs`. Editing the original LaTeX updates both formats on the next deployment.

For first-time publication, put this project in its own GitHub repository, with the workflow, site files, selected LaTeX sources, and their figure files on the `main` branch. In **Settings → Pages → Build and deployment**, select **GitHub Actions** as the source, then run **Publish Math 131 notes** from the Actions tab or push to `main`. See [GitHub’s Pages setup documentation](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site).

Every push to `main` recompiles the PDFs, converts the notes to HTML with Pandoc and native MathML, and renders TikZ figures as SVG. The site is published only after a successful build. If the build fails, check the workflow log for the lecture and converter error.
