# Rapport PRJINFO-18 : source LaTeX

Compiler avec XeLaTeX (TeX Live 2023+), depuis ce dossier :

    latexmk -xelatex rapport.tex
    cp rapport.pdf ../Rapport_PRJINFO-18.pdf

- `rapport.tex` : document principal
- `preamble.tex` : mise en page (titres de chapitre, flottants, en-tête, tableaux, code)
- `chapitres/` : une partie par fichier
- `figures/` : images et logos ; `gantt.png` et `processus.png` sont des captures des slides 3 et 5 de la présentation, à refaire si le planning ou le contexte change
