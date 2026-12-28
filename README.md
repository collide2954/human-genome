# Human genome in numbers

One static page about the human genome. It covers the GRCh38 and T2T-CHM13 assemblies, genes, transcripts, proteins, regulation, variation, clinical genetics, rare diseases, cancer genomics, pharmacogenomics, complex traits and evolution. The charts are SVG that `src/charts.js` draws, and each has its numbers as a table and a CSV file. The page runs without other libraries.

The buttons at the top show part of the page. `?lens=sequence`, `?lens=genes`, `?lens=variation` and `?lens=clinic` in the address do the same.

## Commands

| Command | What it does |
| --- | --- |
| `npm run serve` | Serves the page at http://127.0.0.1:8080/ |
| `npm run lint` | Runs ESLint, Stylelint and html-validate, which also reject comments |
| `npm test` | Runs the linters, the unit tests, and Playwright tests at desktop and phone widths |
| `npm run snapshot` | Rebuilds `src/snapshot.js` from the files and APIs in `src/queries.js` |
| `npm run snapshot -- assembly` | Rebuilds only the named sections |

`SNAPSHOT_CACHE` names a folder that keeps the downloaded files between runs. The Playwright tests need Chromium, which `npx playwright install chromium` installs.

## Publishing

The `Publish site` workflow deploys to https://collide2954.github.io/human-genome/ after every push to `master` and after each weekly snapshot. The repository's Pages source must be set to GitHub Actions.

`.github/workflows/snapshot.yml` rebuilds the data every Sunday. When a source fails, its section keeps the last values, the run shows a warning, and the page shows the range of dates.

## Files

- `src/queries.js` has every file and API behind the numbers.
- `src/facts.js` has the sources, the decoder examples and the fixed values from cited papers.
- `src/findings.js` writes the first sentence of each section from the data.
- `src/charts.js` draws the charts. `src/stats.js` has the statistics.
- `scripts/snapshot.mjs` pulls the data every week. `scripts/export.mjs` writes it to `snapshot.json`, which the page links as a download.
- `scripts/sections.mjs` runs each section and keeps the last values when a source fails. `scripts/streams.mjs` unzips the large files while they download.
- `og.png` is the preview picture of a shared link.

The other files in `scripts/` read the sources.

| File | Sources |
| --- | --- |
| `parsers.mjs` | NCBI assembly reports and statistics, UCSC tables |
| `genes.mjs`, `catalogs.mjs` | GENCODE, HGNC, MANE, NCBI Gene |
| `sequence.mjs`, `twobit.mjs` | The hg38 2bit file |
| `proteins.mjs`, `networks.mjs` | UniProt, InterPro, Pharos, HPA, GTEx, STRING, Reactome, GO |
| `regulation.mjs`, `structure.mjs` | ENCODE, CpG islands, GtRNAdb, mitochondrial genome, T2T annotation |
| `variation.mjs` | dbSNP, dbVar, gnomAD, ClinGen dosage |
| `populations.mjs` | GWAS Catalog ancestry, Allen Ancient DNA Resource, IGSR, human assemblies at NCBI |
| `clinical.mjs` | ClinVar, ClinGen, InterPro domains, STRchive |
| `rare.mjs` | HPO, Orphanet, Genetic Testing Registry, FDA gene therapies, ClinicalTrials.gov |
| `cancer.mjs` | IntOGen, NCI Genomic Data Commons |
| `pgx.mjs` | CPIC, FDA pharmacogenomic biomarkers, ClinPGx |
| `traits.mjs` | GWAS Catalog associations, PGS Catalog, Pan-UKB |
| `evolution.mjs` | NCBI orthologs and taxonomy, Alliance of Genome Resources, Ensembl Compara, NCBI Datasets, UCSC phastCons |

## Reading the numbers

Positions are GRCh38.p14 coordinates. They start at 1 and include both ends. The UCSC tables start at 0 and are converted. Chromosome totals cover 1 to 22, X and Y unless the mitochondrial genome is named. "Sequenced bases" are bases that are not N.

T2T-CHM13v2.0 is the CHM13 cell line with chromosome Y from HG002. A difference between the two assemblies includes differences between people.

GWAS participants are summed over studies, so a cohort counts in every study that uses it. Ancestry labels are the broad ancestral categories of the GWAS Catalog, and every population label is the label of its source. Ancient dates are mean dates in years before 1950 CE.

ClinVar counts use the aggregate germline classification of each record in the GRCh38 VCF. The groups are P, P/LP, LP, VUS, LB, B/LB, B, conflicting and other. Records without a germline classification are counted apart.

The effect column of the GWAS Catalog has both odds ratios and betas. The effect-size chart uses only disease traits whose confidence interval is not in units.

The rows of the evolution charts are the deepest NCBI taxon that a species shares with human. The charts do not show divergence dates, because the terms of TimeTree allow only personal research and teaching use and do not allow redistribution. Ortholog depth is a minimum age. It comes from NCBI Orthologs for vertebrates and from the stringent set of the Alliance for fly, worm and yeast. The human homology file of Ensembl leaves out the pairs of human and mouse, so those come from the mouse file.

Values that a caption calls "Fixed values" come from the cited paper and change only when the page is edited.

## Licenses of the data

- Pan-UKB results are [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/), credited to Pan-UKB and UK Biobank.
- Alliance data are [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).
- CPIC content is CC0.
- Counts derived from ClinPGx (formerly PharmGKB) clinical and label annotations are shared under [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/), like the data they come from.

OncoKB, COSMIC and PharmVar are left out. The terms of OncoKB forbid sharing its content outside publications, COSMIC needs a login, and the API of PharmVar needs an account key.
