import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  findings, assemblyNumbers, sequenceNumbers, proteinLabel, trnaPairs,
} from '../../src/findings.js';

test('proteinLabel names a protein by its first gene and counts the rest', () => {
  assert.equal(proteinLabel({ acc: 'P61769', gene: 'B2M' }), 'B2M');
  assert.equal(proteinLabel({ acc: 'P62805', gene: 'H4C1; H4C2; H4C3' }), 'H4C1 and 2 more');
  assert.equal(proteinLabel({ acc: 'P01858', gene: '' }), 'P01858');
});
import snapshot from '../../src/snapshot.js';

const chrom = (c, length, ungapped) => ({ chrom: c, length, ungapped, gc: 41, spanned: 1, unspanned: 1, refseq: null, genbank: null });

const fixture = {
  generated: '2026-11-08T06:17:00.000Z',
  assembly: {
    grch38: {
      name: 'GRCh38.p14',
      altLoci: 35,
      roles: [
        { role: 'assembled-molecule', count: 4, length: 400016569 },
        { role: 'unlocalized-scaffold', count: 42, length: 6978808 },
        { role: 'unplaced-scaffold', count: 127, length: 4485509 },
        { role: 'alt-scaffold', count: 261, length: 109535387 },
        { role: 'fix-patch', count: 164, length: 65946498 },
        { role: 'novel-patch', count: 90, length: 23679459 },
      ],
      chromosomes: [chrom('1', 248956422, 230481121), chrom('21', 46709983, 40088623), chrom('Y', 57227415, 26415048), chrom('MT', 16569, 16569)],
    },
    t2t: {
      name: 'T2T-CHM13v2.0',
      chromosomes: [chrom('1', 248387328, 248387328), chrom('21', 45090682, 45090682), chrom('Y', 62460029, 62460029)],
    },
    centromeres: { 1: 2905865, 21: 2050048, Y: 227095 },
    gaps: { 1: { contig: { count: 2, bp: 100 } } },
  },
  sequence: {
    chromosomes: [
      {
        chrom: '1', length: 1000, A: 300, C: 200, G: 200, T: 300, N: 0, cpg: 10, masked: 500, g4: { plus: 3, minus: 4 },
      },
      {
        chrom: '19', length: 1000, A: 250, C: 250, G: 250, T: 250, N: 0, cpg: 20, masked: 600, g4: { plus: 5, minus: 5 },
      },
      {
        chrom: 'MT', length: 100, A: 25, C: 25, G: 25, T: 25, N: 0, cpg: 4, masked: 0, g4: { plus: 0, minus: 0 },
      },
    ],
    homopolymers: {
      A: { length: 72, chrom: '4', start: 1 }, C: { length: 29, chrom: '7', start: 1 }, G: { length: 81, chrom: '2', start: 1 }, T: { length: 90, chrom: '12', start: 66057593 },
    },
  },
};

fixture.repeats = {
  rmsk: {
    total: { count: 50, bp: 1000 },
    families: [{ cls: 'LINE', family: 'L1', count: 10, bp: 400 }, { cls: 'SINE', family: 'Alu', count: 30, bp: 300 }],
    alu: { AluY: { count: 5, bp: 50 }, AluS: { count: 20, bp: 200 }, AluJ: { count: 5, bp: 50 } },
    l1hs: { count: 8, fullLength: 3 },
  },
  superDups: { pairs: 4, kinds: { intra: 1, inter: 3 }, covered: { 1: 60, 19: 40 } },
  tandem: {
    units: [{ unit: '1', count: 7, bp: 70 }, { unit: '2', count: 5, bp: 50 }],
    motifs: [{ motif: 'A', count: 7, bp: 70 }, { motif: 'AC', count: 4, bp: 40 }],
  },
};

fixture.genes = {
  release: { gencode: '50', ensembl: '116', date: '2026-04-08' },
  genes: {
    total: 100, byType: { protein_coding: 40, lncRNA: 30, processed_pseudogene: 20, miRNA: 10 }, byChrom: { 1: { protein_coding: 30 }, 19: { protein_coding: 10 } },
  },
  transcripts: { total: 500, byType: { protein_coding: 200, nonsense_mediated_decay: 50 } },
  spans: { pc: { summary: { median: 29403 } }, longest: [{ name: 'RBFOX1', span: 2473539 }] },
  isoforms: { summary: { median: 15 }, top: [{ name: 'ZBTB20', n: 361 }] },
  mane: { transcripts: 38, singleExon: 3, exons: { summary: { median: 8 }, top: [{ name: 'TTN', exons: 363 }] } },
  territory: {
    cds: 20, utr: 40, ncExon: 60, intron: 1000,
  },
  immune: {
    IGH: {
      V: 61, D: 37, J: 6, C: 9, pseudo: 95,
    },
  },
};
fixture.catalogs = {
  hgnc: {
    approved: 45289, locusGroups: { 'protein-coding gene': 19299, pseudogene: 14671 }, spreadsheet: { count: 26 }, pseudoParents: [{ parent: 'RN7SK', n: 293 }, { parent: 'RPL21', n: 137 }],
  },
  geneInfo: { types: { 'protein-coding': 20600 } },
  mane: { select: 19363 },
};

const codonFixture = Array.from({ length: 64 }, (_, i) => ([48, 50, 56].includes(i) ? 0 : 10));
codonFixture[34] = 400;
codonFixture[25] = 2;
fixture.sequence.mane = {
  classes: {
    'GT-AG': 90, 'GC-AG': 8, 'AT-AC': 1, other: 1,
  },
  kozak: Array.from({ length: 10 }, (_, i) => (i === 3 ? [6, 1, 2, 1] : [1, 1, 1, 1])),
  stops: { TAA: 3, TAG: 2, TGA: 5 },
  coding: 10,
  codons: codonFixture,
};

fixture.proteins = {
  release: '2026_03',
  count: 20431,
  lengths: { summary: { n: 20431, median: 415, mean: 558.8 } },
  longest: [{ acc: 'Q8WZ42', gene: 'TTN', length: 34350 }],
  pdb: { withAny: 8856, top: [{ acc: 'P61769', gene: 'B2M', n: 1345 }] },
  transmem: { counts: [15200, 2391, 325, 159, 413, 77, 277, 945], proteins: 5231 },
  signal: 3616,
  pfam: { withAny: 19457, top: [{ id: 'PF00096', n: 681, name: 'Zinc finger, C2H2 type', short: 'zf-C2H2' }] },
  disorder: { residues: 1141682, proteins: 11304 },
  ptm: {
    phosphoS: 33295, phosphoT: 6065, phosphoY: 2153, nGlyco: 16263,
  },
};
fixture.targets = {
  count: 20412,
  levels: {
    Tclin: 704, Tchem: 1904, Tbio: 12303, Tdark: 5501,
  },
};
fixture.expression = {
  hpa: {
    specificity: { 'Tissue enriched': 3132 },
    enriched: [{ tissue: 'testis', n: 932 }, { tissue: 'brain', n: 475 }],
    blood: { proteins: 4520, top: [{ gene: 'ALB', im: 4e13, ms: null }], lowest: { gene: 'IL6', im: 1200, ms: 5000 } },
  },
  gtex: {
    release: 'v10',
    tissues: ['Testis', 'Whole_Blood', 'Liver'],
    expressed: [25533, 11947, 15000],
    sites: [{ id: 'Testis', name: 'Testis' }, { id: 'Whole_Blood', name: 'Whole Blood' }, { id: 'Liver', name: 'Liver' }],
  },
};

fixture.networks = {
  version: '12.5',
  edges: {
    all: 6000000, medium: 900000, high: 250000, highest: 120000,
  },
  proteins: { all: 19500, high: 16000 },
  hubs: [{ id: '9606.ENSP1', name: 'UBC', degree: 2500 }],
};
fixture.pathways = {
  release: '98',
  pathways: 2700,
  proteins: 11000,
  topLevel: [
    {
      id: 'R-HSA-162582', name: 'Signal Transduction', proteins: 2700, pathways: 500,
    },
    {
      id: 'R-HSA-1430728', name: 'Metabolism', proteins: 2100, pathways: 600,
    },
    {
      id: 'R-HSA-168256', name: 'Immune System', proteins: 2000, pathways: 200,
    },
  ],
};
fixture.ontology = {
  annotations: 1005,
  not: 5,
  proteins: 19800,
  types: { protein: 19800, miRNA: 3000, protein_complex: 2000 },
  byAspect: {
    P: {
      experimental: 300, phylogenetic: 100, computational: 50, author: 38, electronic: 112,
    },
    F: {
      experimental: 150, phylogenetic: 0, computational: 0, author: 0, electronic: 100,
    },
    C: {
      experimental: 50, phylogenetic: 0, computational: 0, author: 0, electronic: 100,
    },
  },
};

test('findings state the network, pathway and ontology sections as numbers', () => {
  const f = findings(fixture);
  assert.equal(f.interactions, 'STRING 12.5 links 16,000 human proteins by 250,000 interactions scored 0.7 or more. UBC has the most partners, 2,500');
  assert.equal(f.pathways, 'Reactome 98 places 11,000 human proteins in 2,700 pathways. Signal Transduction is the largest of 3 top-level pathways, with 2,700 proteins');
  assert.equal(f.ontology, 'GO holds 1,000 annotations of 19,800 human proteins and 5,000 other gene products. 31.2% of the annotations are electronic (IEA)');
});

test('findings state the protein sections as numbers', () => {
  const f = findings(fixture);
  assert.equal(f.proteome, 'UniProt 2026_03 lists 20,431 reviewed human proteins. The median length is 415 residues, and the longest, TTN, has 34,350');
  assert.equal(f.structures, '8,856 reviewed human proteins (43.3%) have at least one PDB structure. B2M is in the most PDB entries, 1,345');
  assert.equal(f.membrane, '5,231 proteins cross a membrane, 2,391 of them once and 945 seven times. 3,616 have a signal peptide');
  assert.equal(f.domains, '95.2% of reviewed human proteins have a Pfam domain. The most common is zf-C2H2 (PF00096), in 681 proteins');
  assert.equal(f.modifications, '10% of residues are in disordered regions. UniProt lists 33,295 phosphoserines, 6,065 phosphothreonines and 2,153 phosphotyrosines');
  assert.equal(f.targets, 'Pharos counts 704 targets of approved drugs (Tclin) among 20,412 human proteins. 5,501 proteins are Tdark');
});

test('findings state the expression sections as numbers', () => {
  const f = findings(fixture);
  assert.equal(f.specificity, 'HPA calls 3,132 genes tissue enriched. The tissues with the most are testis, with 932, and brain, with 475');
  assert.equal(f.gtex, 'In GTEx v10, 25,533 genes reach a median of 1 TPM in Testis, the most of any tissue. Whole Blood has the fewest, 11,947');
  assert.equal(f.plasma, 'The plasma levels of 4,520 proteins in HPA are between 1.2 ng/L for IL6 and 40 g/L for ALB');
});

fixture.regulation = {
  ccre: {
    count: 1000,
    classes: {
      dELS: { count: 600, bp: 120 }, pELS: { count: 200, bp: 50 }, PLS: { count: 100, bp: 20 }, 'CA-CTCF': { count: 100, bp: 10 },
    },
  },
  cpg: { count: 30, bp: 20, promoters: { tss: 200, inIsland: 120 } },
};
fixture.trnas = { genes: 432, anticodons: { 'Ala-AGC': 26, 'Glu-CTC': 8, 'Met-CAT': 11 } };
fixture.encode = { total: 20450, assays: [{ name: 'TF ChIP-seq', n: 3502 }] };

const mtGene = (kind, i) => ({
  name: `${kind}${i}`, start: i, end: i + 1, strand: '+', kind, product: null,
});
fixture.structure = {
  mito: {
    genes: [...Array.from({ length: 13 }, (_, i) => mtGene('protein', i)), ...Array.from({ length: 22 }, (_, i) => mtGene('tRNA', i)), ...Array.from({ length: 2 }, (_, i) => mtGene('rRNA', i))],
    variants: { positions: 8793 },
  },
  censat: {
    total: 240521368,
    classes: { hor: 70325827, hsat3: 69334314 },
    arrays: { hor: [{ chrom: '18', bp: 5479654 }, { chrom: '21', bp: 432213 }] },
    byChrom: { Y: { hsat3: 21685400, hsat1B: 14206138 } },
  },
};
fixture.genes.genes.byChrom.X = { protein_coding: 867 };
fixture.genes.genes.byChrom.Y = { protein_coding: 61 };

fixture.variation = {
  dbsnp: {
    build: 157, total: 1206053617, ss: { total: 4849775973 }, status: { 'Live RS': 1172689405 },
  },
  sv: {
    classes: {
      deletion: 2178603, duplication: 634313, cnv: 153161, insertion: 1651014,
    },
  },
};
fixture.constraint = {
  gnomad: { genes: 17331, below06: 3784 },
  dosage: { hi: { 3: 422 }, ts: { 3: 3 } },
  byDosage: { sufficient: { n: 314, median: 0.279 }, other: { n: 17017, median: 0.972 } },
};

const channels = (entries) => Array.from({ length: 96 }, (_, i) => entries[i] ?? 0);
fixture.clinvar = {
  records: 1000,
  classes: {
    Pathogenic: 50, 'Pathogenic/Likely pathogenic': 10, 'Likely pathogenic': 20, 'Uncertain significance': 500, 'Likely benign': 200, 'Benign/Likely benign': 20, Benign: 100, Conflicting: 50, Other: 10, none: 40,
  },
  stars: { Pathogenic: [0, 0, 0, 9, 1], 'Uncertain significance': [0, 0, 0, 1, 0] },
  spectrum: { plp: channels({ 34: 30, 64: 10, 0: 40 }), blb: channels({ 34: 60, 0: 20 }) },
};
fixture.clinvarTable = {
  submitters: {
    'P/LP': [6, 2], VUS: [10, 0], 'B/LB': [4, 4], Conflicting: [0, 4],
  },
  lollipops: {
    BRCA1: { up: [[10, 'truncating', 9, 'Arg'], [20, 'missense', 1, 'Gly']] },
    MYH7: { up: [[403, 'missense', 3, 'Arg'], [500, 'truncating', 1, 'Gln']] },
  },
};
fixture.clinvarGrowth = {
  points: [
    { release: '2017-12-31', records: 100, classes: { 'Uncertain significance': 40 } },
    { release: '2026-11-01', records: 1000, classes: { 'Uncertain significance': 500 } },
  ],
};
fixture.validity = { curations: 3722, genes: 3072, classes: { Definitive: 2322, Disputed: 200, Refuted: 49 } };
fixture.regions = { regions: 513, hi: { 3: 42 }, ts: { 3: 20 } };
fixture.expansions = { loci: [{ year: 1991 }, { year: 2019 }, { year: 2015 }, { year: null }], evidence: { Definitive: 2 } };

test('findings state the clinical variant sections as numbers', () => {
  const f = findings(fixture);
  assert.equal(f.clinvar, "ClinVar's GRCh38 file lists 1,000 variants. 50% are of uncertain significance, and 8% are pathogenic or likely pathogenic");
  assert.equal(f.review, 'Expert panels have reviewed 10 ClinVar variants. 66.7% of classified variants have one submitter');
  assert.equal(f.growth, 'ClinVar grew from 100 variants in December 2017 to 1,000 in November 2026. It now has 12.5 times as many variants of uncertain significance');
  assert.equal(f.lollipops, "90% of BRCA1's P/LP variants placed on the protein truncate it. In MYH7, 75% are missense");
  assert.equal(f.spectrum, 'P/LP SNVs in ClinVar have 1.00 transitions per transversion, and B/LB SNVs have 3.00');
  assert.equal(f.validity, 'ClinGen has curated 3,722 gene-disease pairs in 3,072 genes. 2,322 are definitive, and 249 are disputed or refuted');
  assert.equal(f.cnvregions, 'ClinGen has curated 513 genomic regions. 42 are haploinsufficient and 20 are triplosensitive');
  assert.equal(f.expansions, 'STRchive lists 4 disease-linked tandem repeat loci, 2 of them with definitive evidence. 2 were found in 2015 or later');
});

fixture.hpo = {
  diseases: 1000, perDisease: { median: 15 }, systems: [{ id: 'HP:0033127', name: 'Abnormality of the musculoskeletal system', diseases: 662 }],
};
fixture.orphanet = {
  prevalence: { disorders: 5807, classes: { '<1 / 1 000 000': 3470 } },
  ages: { onset: { Neonatal: 2754 } },
};
fixture.gtr = { tests: 63430, labs: 291, genesPerTest: { counts: [2391, 54890, 3209, 2435, 486, 19] } };
fixture.fda = [{ trade: 'LUXTURNA' }, { trade: 'ZOLGENSMA' }, { trade: 'KYMRIAH' }, { trade: 'HEMACORD' }];

test('findings state the rare disease and testing sections as numbers', () => {
  const f = findings(fixture);
  assert.equal(f.hpo, 'HPO annotates 1,000 rare diseases, with a median of 15 phenotype terms. 66.2% of the diseases involve the musculoskeletal system');
  assert.equal(f.orphanet, '3,470 of 5,807 Orphanet disorders affect fewer than 1 in a million people. 2,754 can start in the newborn period');
  assert.equal(f.gtr, 'The Genetic Testing Registry lists 63,430 current tests from 291 laboratories. 86.5% of the tests cover one gene');
  assert.equal(f.therapy, 'FDA lists 4 approved cell and gene therapy products. 3 of them deliver or modify genes, and 2 of these use AAV vectors');
  assert.equal(f.yield, 'Genome sequencing diagnosed 41% of children with a suspected genetic disease. Exome sequencing diagnosed 36% and microarray 10%');
  assert.equal(f.prenatal, 'Cell-free DNA screening detects 99.7% of trisomy 21 pregnancies with a false-positive rate of 0.04%');
});

fixture.ancestry = { stages: { initial: { European: 870, 'African American or Afro-Caribbean': 30, 'East Asian': 100 } } };
fixture.ancient = { version: 'v66.p1', individuals: 17629, oldest: { id: 'Denisova25', age: 185000, place: 'Russia' } };
fixture.igsr = { panel: { samples: 3202, populations: Array.from({ length: 26 }, (_, i) => ({ code: `P${i}` })) } };
fixture.assemblies = { total: 2594, byYear: { 2025: { Chromosome: 10 }, 2026: { Chromosome: 600, Scaffold: 55 } }, best: { n50: 173035924 } };

test('findings state the population and ancient genome sections as numbers', () => {
  const f = findings(fixture);
  assert.equal(f.ancestry, '87% of GWAS discovery participants in the GWAS Catalog are listed as European, and 3% as African American or Afro-Caribbean');
  assert.equal(f.ancient, 'The AADR v66.p1 holds 17,629 ancient individuals. The oldest, Denisova25 from Russia, is dated to 185,000 years before present');
  assert.equal(f.panels, 'The 1000 Genomes 30x set holds 3,202 genomes from 26 populations. gnomAD v4 pools 807,162 people');
  assert.equal(f.assemblies, 'NCBI lists 2,594 human genome assemblies, of which 655 were released in 2026. The longest contig N50 is 173 Mb');
});

fixture.intogen = {
  drivers: { genes: 633, cancerTypes: 86, top: [{ gene: 'TP53', types: 74 }, { gene: 'PIK3CA', types: 47 }] },
  cohorts: {
    burden: [
      { cancer: 'CML', name: 'Chronic Myelogenous Leukemia', cohorts: [{ platform: 'WXS', samples: 97, perSample: 1.5 }] },
      {
        cancer: 'ACC',
        name: 'Adrenocortical Carcinoma',
        cohorts: [{ platform: 'WXS', samples: 90, perSample: 100 }, { platform: 'WXS', samples: 10, perSample: 200 }, { platform: 'WGS', samples: 20, perSample: 900 }],
      },
      { cancer: 'SKIN', name: 'Skin', cohorts: [{ platform: 'WGS', samples: 26, perSample: 107513 }] },
      { cancer: 'COAD', name: 'Colon Adenocarcinoma', cohorts: [{ platform: 'WXS', samples: 50, perSample: 2273.7 }] },
    ],
  },
};
fixture.gdc = {
  cases: 50571,
  projects: 93,
  tcga: {
    genes: ['TP53', 'KRAS'],
    projects: [{ project: 'TCGA-UCS', name: 'Uterine Carcinosarcoma', tested: 57 }, { project: 'TCGA-PAAD', name: 'Pancreatic Adenocarcinoma', tested: 185 }, { project: 'TCGA-XX', name: 'Empty', tested: 0 }],
    mutated: { TP53: { 'TCGA-UCS': 49, 'TCGA-PAAD': 99 }, KRAS: { 'TCGA-PAAD': 106 } },
  },
};
fixture.clinvar.oncogenicity = {
  Oncogenic: 472, 'Likely oncogenic': 1299, 'Uncertain significance': 617, Benign: 6, 'Likely benign': 6, 'Oncogenic/Likely oncogenic': 2, 'Conflicting classifications of oncogenicity': 3,
};
fixture.cpic = {
  pairs: { levels: { A: 23, D: 3 }, byGene: [{ gene: 'CYP2C9', levels: { A: 12 } }, { gene: 'CYP2D6', levels: { A: 11, B: 11 } }, { gene: 'ABCB1', levels: { D: 3 } }] },
  phenotypes: {
    genes: [
      { gene: 'CYP2C19', shares: { American: 0.372, Oceanian: 0.965, European: 0.604 } },
      { gene: 'CYP2C9', shares: { Oceanian: 0.088, 'Near Eastern': 0.389 } },
    ],
  },
  cyp2d6: { alleles: 208, phenotypes: { European: { 'Poor Metabolizer': 0.065 }, Oceanian: { 'Poor Metabolizer': 0.0031 }, Latino: { 'Normal Metabolizer': 0.5 } } },
};
fixture.fdaPgx = {
  rows: 692, drugs: 440, biomarkers: 177, areas: [{ area: 'Oncology', rows: 334 }, { area: 'Neurology', rows: 57 }],
};
fixture.clinpgx = { annotations: { annotations: 5186, levels: { '1A': 311, 3: 4482, 4: 308 } } };

test('findings state the cancer genomics and pharmacogenomics sections as numbers', () => {
  const f = findings(fixture);
  assert.equal(f.drivers, 'IntOGen calls 633 genes cancer drivers across 86 cancer types. TP53 is a driver in 74 of them');
  assert.equal(f.tcga, 'TP53 has a somatic mutation in 86% of TCGA Uterine Carcinosarcoma cases, the highest share among 2 drivers and 2 projects');
  assert.equal(f.burden, 'Exome cohorts in IntOGen average 1.5 mutations per tumor in Chronic Myelogenous Leukemia and 2,274 in Colon Adenocarcinoma');
  assert.equal(f.somatic, 'The GDC holds 50,571 cases from 93 projects. ClinVar lists 2,405 somatic oncogenicity classifications');
  assert.equal(f.cpic, 'CPIC rates 23 gene-drug pairs level A, across 2 genes. CYP2C9 has the most, 12');
  assert.equal(f.phenotypes, "In CPIC's tables, 37.2% of the American group and 96.5% of the Oceanian group have a predicted high-risk CYP2C19 phenotype");
  assert.equal(f.cyp2d6, 'CPIC lists 208 CYP2D6 alleles. The share of predicted poor metabolizers is between 0.3% in the Oceanian group and 6.5% in the European group');
  assert.equal(f.fdalabels, "FDA's biomarker table pairs 440 drugs with 177 biomarkers in 692 rows. 48.3% of the rows are in oncology");
  assert.equal(f.clinpgx, 'ClinPGx holds 5,186 clinical annotations. 311 have level 1A and 4,482 have level 3');
});

fixture.gwas = {
  associations: 1205644,
  studies: 76646,
  significant: 1027700,
  byYear: { 2015: { associations: 13550, studies: 800 }, 2024: { associations: 186064, studies: 33457 }, 2025: { associations: 274946, studies: 62351 } },
  topTraits: [{ trait: 'body height', n: 45250 }],
  topGenes: [{ gene: 'FADS2', n: 13652 }],
  effects: {
    n: 24908, median: 1.15, orEdges: [1, 1.1, 1.25, 1.5, 2, 3, 5, 10], counts: [[8735], [7348], [3316], [2114], [1478], [957], [544], [416]],
  },
};
fixture.pgs = {
  catalog: { scores: 7029, traits: 820 },
  variants: { median: 127770 },
  ancestry: { gwas: { European: 900, 'East Asian': 100 }, evaluation: { European: 70, 'East Asian': 30 } },
  performance: { auroc: { n: 5876, median: 0.657 }, r2: { median: 0.07 } },
};
fixture.panukb = { eur: { passing: 452, median: 0.1175, top: [{ description: 'Standing height', h2: 0.5876 }] } };

test('findings state the complex trait sections as numbers', () => {
  const f = findings(fixture);
  assert.equal(f.manhattan, 'The GWAS Catalog holds 1,205,644 associations from 76,646 studies. 85.2% of the associations reach p < 5×10⁻⁸');
  assert.equal(f.gwasgrowth, 'Studies published in 2025 report 274,946 catalog associations, 20 times as many as those published in 2015');
  assert.equal(f.gwastraits, 'Body height is the trait with the most catalog associations, 45,250. FADS2 is the gene with the most, 13,652');
  assert.equal(f.effects, 'Among 24,908 disease associations with odds ratios, the median OR is 1.15. 13.6% have an OR of 2 or more');
  assert.equal(f.pgs, 'The PGS Catalog holds 7,029 scores for 820 traits. The median score uses 127,770 variants');
  assert.equal(f.pgsancestry, '90% of individuals in the source GWAS of polygenic scores are listed as European. In evaluations, the share is 70%');
  assert.equal(f.pgsperformance, 'The median reported AUROC of polygenic scores is 0.657, across 5,876 evaluations. The median R² is 0.07');
  assert.equal(f.heritability, 'The median SNP heritability of 452 UK Biobank traits in European-ancestry people is 0.12. The highest is 0.59, for standing height');
});

fixture.orthologs = {
  vertebrates: { genes: 19298, species: [['9598', 'Pan troglodytes', 'primates', 0, 17788], ['7955', 'Danio rerio', 'rayfinned', 3, 10811], ['7753', 'Lethenteron reissneri', 'other', 4, 4937]] },
  depth: { genes: 19299, nodes: [{ name: 'Homininae', genes: 7, examples: [] }, { name: 'Bilateria', genes: 8004, examples: [] }, { name: 'Opisthokonta', genes: 4560, examples: [] }], none: { genes: 121, examples: [] } },
  models: {
    genes: 19299,
    disease: 2499,
    species: [{
      taxon: '10090', name: 'Mus musculus', genes: 18184, disease: 2492,
    }, {
      taxon: '7227', name: 'Drosophila melanogaster', genes: 10710, disease: 1824,
    }],
  },
};
fixture.compara = { species: [{ species: 'pan_troglodytes', name: 'Pan troglodytes', median: 99.3 }, { species: 'mus_musculus', name: 'Mus musculus', median: 86.9 }, { species: 'danio_rerio', name: 'Danio rerio', median: 58.3 }] };
fixture.eukaryotes = { total: 4, points: [[12.16, 6000, 7, 'Saccharomyces cerevisiae S288C'], [2728.22, 22000, 0, 'Mus musculus'], [3099.44, 20076, 0, 'Homo sapiens'], [9463.68, 1581980, 6, 'Tanacetum coccineum']] };
fixture.primates = { total: 481, species: 249, names: ['Gorilla gorilla', 'Macaca mulatta'], points: [['2023-01-01', 151425642, 3, 0], ['2025-07-24', 162285572, 3, 1]], apes: [{ name: 'Gorilla gorilla', n50: 151425642 }, { name: 'Pan paniscus', n50: 147478900 }] };
fixture.conservation = {
  bases: 194185798,
  byChrom: { 1: { length: 2000000000, conserved: 150000000 }, 2: { length: 937659104, conserved: 44185798 } },
  classes: { cds: { bases: 38472207, conserved: 24430514 }, intergenic: { bases: 860973000, conserved: 34287253 } },
};

test('findings state the evolution sections as numbers', () => {
  const f = findings(fixture);
  assert.equal(f.orthologs, 'NCBI lists orthologs of human protein-coding genes in 3 species. Pan troglodytes has orthologs of 92.2% of the genes, and Danio rerio has orthologs of 56%');
  assert.equal(f.depth, '4,560 human protein-coding genes have orthologs as distant as Opisthokonta. 121 have none in any species of the two sources');
  assert.equal(f.models, 'Drosophila melanogaster has orthologs of 55.5% of human protein-coding genes and of 73% of ClinGen disease genes');
  assert.equal(f.identity, 'The median identity of one-to-one orthologs is 99.3% in Pan troglodytes and 86.9% in Mus musculus, two of 3 Ensembl species');
  assert.equal(f.eukaryotes, 'Of 4 annotated eukaryote reference genomes, 2 list more protein-coding genes than the human genome, which has 20,076');
  assert.equal(f.primates, 'NCBI holds 481 assemblies of 249 non-human primate species. Macaca mulatta has the longest contig N50, 162.3 Mb');
  assert.equal(f.conservation, 'phastCons marks 6.6% of GRCh38 as conserved across 470 mammals. The share is 63.5% of coding bases and 4% of intergenic bases');
  assert.equal(f.zoonomia, 'At least 10.7% of the human genome is constrained across 240 mammals. 80% of the significantly constrained bases are outside coding exons');
  assert.equal(f.mutation, 'Children in 1,548 Icelandic trios have 1.51 more de novo mutations for each year of the father\'s age. For each year of the mother\'s age, they have 0.37 more');
  assert.equal(f.archaic, 'The Altai Neandertal genome has 52-fold coverage. Non-Africans outside Oceania have 1.8% to 2.6% Neandertal DNA');
  assert.equal(f.apes, 'Complete ape genomes leave 12.5% to 27.3% of each genome outside a one-to-one alignment with human. 215 of their chromosomes are gapless');
});

test('findings state the variation and constraint sections as numbers', () => {
  const f = findings(fixture);
  assert.equal(f.dbsnp, 'dbSNP build 157 holds 1,206,053,617 reference SNP records from 4,849,775,973 submitted variants. 1,172,689,405 of the records are live');
  assert.equal(f.sv, "dbVar's non-redundant sets hold 2,178,603 deletions, 1,651,014 insertions and 634,313 duplications on GRCh38");
  assert.equal(f.constraint, '3,784 of 17,331 genes in gnomAD v4.1 have a LOEUF below 0.6. The median LOEUF of ClinGen haploinsufficient genes is 0.28');
  assert.equal(f.dosage, 'ClinGen finds sufficient evidence of haploinsufficiency for 422 genes and of triplosensitivity for 3');
});

test('findings state the chromosome structure sections as numbers', () => {
  const f = findings(fixture);
  assert.equal(f.mito, "The mitochondrial genome's 100 bp hold 37 genes, 13 for proteins, 22 for tRNAs and 2 for rRNAs. gnomAD finds variants at 8,793 positions");
  assert.equal(f.censat, 'T2T-CHM13 has 240.5 Mb of satellite arrays. 70.3 Mb are active α-satellite HORs, and chromosome 18 has the most, 5.5 Mb');
  assert.equal(f.sexchrom, 'Chromosome X has 867 protein-coding genes and Y has 61. Satellite arrays make up 57.5% of the T2T-CHM13 Y chromosome');
});

test('findings state the regulation sections as numbers', () => {
  const f = findings(fixture);
  assert.equal(f.ccres, "ENCODE's registry lists 1,000 candidate cis-regulatory elements, which cover 10% of GRCh38. 600 of them are distal enhancer-like");
  assert.equal(f.cpgislands, '30 CpG islands cover 1% of GRCh38. 60% of MANE Select transcripts start inside an island');
  assert.equal(f.trna, 'GtRNAdb lists 432 high-confidence tRNA genes. 58 of the 61 sense codons have no gene with an exactly pairing anticodon');
  assert.equal(f.encode, 'ENCODE has released 20,450 human experiments. The most common assay is TF ChIP-seq, with 3,502');
});

test('trnaPairs sets each sense codon against the tRNA genes whose anticodon pairs with it', () => {
  const pairs = trnaPairs(codonFixture, {
    'Ala-AGC': 26, 'Glu-CTC': 8, 'Met-CAT': 11, 'iMet-CAT': 9, 'SeC-TCA': 1,
  });
  assert.equal(pairs.length, 61);
  const of = (codon) => pairs.find((p) => p.codon === codon);
  assert.equal(of('GCT').copies, 26);
  assert.equal(of('GCT').anticodon, 'AGC');
  assert.equal(of('GAG').copies, 8);
  assert.equal(of('GAG').aa, 'Glu');
  assert.equal(of('GAG').perK.toFixed(1), '403.2');
  assert.equal(of('ATG').copies, 11);
  assert.equal(of('GCC').copies, 0);
});

test('findings state the splicing, translation and codon sections as numbers', () => {
  const f = findings(fixture);
  assert.equal(f.splicing, '90% of MANE Select introns start with GT and end with AG. 8 start with GC and end with AG, and 1 starts with AT and ends with AC');
  assert.equal(f.translation, '80% of MANE coding sequences have a purine three bases before the start codon. 50% end with TGA');
  assert.equal(f.codons, 'GAG is the most used codon, with 403.2 per thousand. CGC is the least used sense codon, with 2.0');
});

test('findings state the gene sections as numbers', () => {
  const f = findings(fixture);
  assert.equal(f.genecount, 'The catalogs count from 40 protein-coding genes (GENCODE) to 20,600 (NCBI Gene)');
  assert.equal(f.density, 'Chromosome 1 has 30,000 protein-coding genes per sequenced megabase, and chromosome 19 has 10,000');
  assert.equal(f.genesize, 'The median protein-coding gene spans 29,403 bp. The longest, RBFOX1, spans 2,473,539 bp');
  assert.equal(f.exons, 'A MANE Select transcript has a median of 8 exons. TTN has the most, 363, and 3 transcripts have one');
  assert.equal(f.territory, 'Coding sequence covers 1% of GRCh38. Exons of all genes cover 6%, and introns cover 50%');
  assert.equal(f.isoforms, 'Protein-coding genes have a median of 15 GENCODE transcripts. ZBTB20 has the most, 361');
  assert.equal(f.names, 'HGNC has approved 45,289 gene symbols. It changed 26 symbols that spreadsheets read as dates');
  assert.equal(f.pseudogenes, 'HGNC names 14,671 pseudogenes. RN7SK has the most, 293, and RPL21 has 137');
  assert.equal(f.immune, '61 IGHV, 37 IGHD and 6 IGHJ segments can form 13,542 heavy-chain V-D-J combinations before junctional diversity');
});

test('findings state the repeat sections as numbers', () => {
  const f = findings(fixture);
  assert.equal(f.transposons, "RepeatMasker marks 50% of GRCh38's sequenced bases as repeats. L1 elements cover 20%");
  assert.equal(f.alu, 'GRCh38 has 30 Alu copies, of which 5 are in AluY, the youngest subfamily. It has 8 L1HS copies, of which 3 are at least 6 kb long');
  assert.equal(f.segdups, 'Segmental duplications cover 100 bases, or 5% of GRCh38. 3 of 4 pairs are on different chromosomes');
  assert.equal(f.tandem, 'Tandem Repeats Finder calls 12 tandem repeats. The most frequent units are A and AC');
});

test('sequenceNumbers totals the nuclear chromosomes and the CpG ratio', () => {
  const n = sequenceNumbers(fixture);
  assert.equal(n.acgt, 2000);
  assert.equal(n.gc, 0.45);
  assert.equal(n.cpgOe, 30 / ((450 * 450) / 2000));
  assert.equal(n.g4, 17);
  assert.deepEqual(n.richest, { chrom: '19', gc: 0.5 });
  assert.deepEqual(n.poorest, { chrom: '1', gc: 0.4 });
});

test('findings state the composition and motif sections as numbers', () => {
  const f = findings(fixture);
  assert.equal(f.composition, 'The GC content of GRCh38 is 45%. It is highest on chromosome 19, with 50%, and lowest on chromosome 1, with 40%');
  assert.equal(f.cpg, 'CpG occurs at 29.6% of the rate that the C and G content predicts');
  assert.equal(f.motifs, 'GRCh38 has 17 G-quadruplex motifs. The longest run of one base is 90 T on chromosome 12');
});

test('assemblyNumbers totals the nuclear chromosomes of both assemblies', () => {
  const n = assemblyNumbers(fixture);
  assert.equal(n.grch38Length, 352893820);
  assert.equal(n.grch38Ungapped, 296984792);
  assert.equal(n.grch38N, 55909028);
  assert.equal(n.t2tLength, 355938039);
  assert.equal(n.added, 58953247);
  assert.equal(n.patches, 254);
  assert.deepEqual(n.mostAdded, { chrom: 'Y', bases: 36044981 });
});

test('findings state each assembly section as a number', () => {
  const f = findings(fixture);
  assert.equal(f.chromosomes, 'Chromosome 1 spans 248,956,422 bp in GRCh38. Chromosome 21 is the shortest, with 46,709,983 bp');
  assert.equal(f.gaps, 'GRCh38 leaves 55,909,028 bases of its chromosomes as N, which is 15.8% of their length');
  assert.equal(f.scaffolds, 'GRCh38.p14 also has 261 alternate loci in 35 regions and 254 patches');
  assert.equal(f.t2t, 'T2T-CHM13 sequences 58,953,247 more bases than GRCh38. Chromosome Y accounts for 36,044,981 of them');
});

test('the real snapshot gives every finding as plain text without filler words', () => {
  const f = findings(snapshot);
  assert.ok(Object.keys(f).length >= 4);
  for (const [key, text] of Object.entries(f)) {
    assert.equal(typeof text, 'string', key);
    assert.ok(text.length > 10 && text.length < 160, `${key}: ${text}`);
    for (const sentence of text.split('. ')) assert.ok(sentence.length < 140, `${key}: ${sentence}`);
    assert.doesNotMatch(text, /;|\.$|–/, `${key}: ${text}`);
    assert.doesNotMatch(text, /NaN|undefined|null|Infinity/, `${key}: ${text}`);
    assert.doesNotMatch(text, /\b(only|just|mere|merely|soar\w*|plung\w*|stagger\w*|shock\w*|remarkabl\w*|astonish\w*)\b/i, `${key}: ${text}`);
  }
});
