# Math 131 lecture site

The site groups the probability lecture notes into ten expandable modules. Each lesson has a stable URL, an inline PDF, and links to open the PDF or download its LaTeX source.

## Update the course

- Edit the original `Lecture*.tex` files in this folder. Keep referenced figures available in the repository at the paths used by LaTeX.
- Move or reorder a lesson by cutting and pasting its entry in [modules.json](modules.json). Entries are the LaTeX filenames without `.tex`. Moving a lesson preserves its URL.
- Change a lesson's display title in [lessons.json](lessons.json). To add a lesson, add its `.tex` file, title, and module entry.

The initial list starts at Lecture 2 because no Lecture 1 source was present. It uses Lecture 16 for moment generating functions and includes both Lecture 21 topics as separate lessons. The alternate `Lecture15_MGFs.tex` is outside the published list.

## Preview and publish

With Node.js and `pdflatex` (from TeX Live or MiKTeX) on your PATH, run `node site/build.mjs` from the course folder. Open `_site/index.html` to preview the navigation. A local HTTP server rooted at `_site` can also be used to test the embedded PDFs. To preview using the existing local PDFs, run `node site/build.mjs --existing-pdfs`.

For first-time publication, put this project in its own GitHub repository, with the workflow, site files, selected LaTeX sources, and their figure files on the `main` branch. In **Settings → Pages → Build and deployment**, select **GitHub Actions** as the source, then run **Publish Math 131 notes** from the Actions tab or push to `main`. See [GitHub’s Pages setup documentation](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site).

Every push to `main` recompiles the selected lectures and uploads the generated `_site` directory. If compilation fails, check the workflow log for the lecture and LaTeX error. The deployment job runs only after a successful build.
