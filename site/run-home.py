"""Execute homepage code blocks in order and return their text and figures."""

from contextlib import redirect_stdout
from io import StringIO
import json
from pathlib import Path
import sys

import matplotlib

matplotlib.use("Agg")
import matplotlib.pyplot as plt


def run_cells(cells, output_dir):
    output_dir.mkdir(parents=True, exist_ok=True)
    scope = {"__name__": "__main__", "__file__": "home_page.ipynb"}
    results = []
    for cell_index, code in enumerate(cells, start=1):
        outputs = []
        console = StringIO()
        figure_count = 0

        def capture_text():
            text = console.getvalue().rstrip()
            if text:
                outputs.append({"text": text})
            console.seek(0)
            console.truncate()

        def capture_figures(*args, **kwargs):
            nonlocal figure_count
            capture_text()
            for number in plt.get_fignums():
                figure = plt.figure(number)
                figure_count += 1
                filename = f"cell-{cell_index}-figure-{figure_count}.svg"
                labels = [
                    ax.get_title() or " vs ".join(filter(None, (ax.get_ylabel(), ax.get_xlabel())))
                    for ax in figure.axes
                ]
                description = "; ".join(filter(None, labels)) or "Matplotlib figure"
                figure.savefig(output_dir / filename, bbox_inches="tight",
                               metadata={"Title": description})
                outputs.append({"figure": filename, "description": description})
                plt.close(figure)

        # Capture explicit show() calls and figures left open at the end of a cell.
        plt.show = capture_figures
        with redirect_stdout(console):
            exec(compile(code, f"home_page.ipynb (code cell {cell_index})", "exec"), scope)
        capture_figures()
        results.append(outputs)
    return results


if __name__ == "__main__":
    print(json.dumps(run_cells(json.load(sys.stdin), Path(sys.argv[1]))))
