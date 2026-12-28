import {
  exact, pct, codonOf, perLiter, GENETIC_CODE, AA3, bases, longDate,
} from './lib.js';
import { reverseComplement } from './stats.js';
import {
  GENE_THERAPIES, DIAGNOSTIC_YIELD, CFDNA_SCREENING, GNOMAD_V4, ZOONOMIA, DE_NOVO, ARCHAIC_GENOMES, ARCHAIC_ANCESTRY, APE_GENOMES,
} from './facts.js';

const nuclear = (list) => list.filter((c) => c.chrom !== 'MT');
const sum = (list, key) => list.reduce((n, x) => n + (x[key] ?? 0), 0);
const role = (asm, name) => asm.roles.find((r) => r.role === name);

export const assemblyNumbers = (snap) => {
  const { grch38, t2t } = snap.assembly;
  const g = nuclear(grch38.chromosomes);
  const t = nuclear(t2t.chromosomes);
  const grch38Length = sum(g, 'length');
  const grch38Ungapped = sum(g, 'ungapped');
  const t2tLength = sum(t, 'length');
  const perChrom = t.map((c) => ({ chrom: c.chrom, bases: c.length - g.find((x) => x.chrom === c.chrom).ungapped }));
  return {
    grch38Length,
    grch38Ungapped,
    grch38N: grch38Length - grch38Ungapped,
    t2tLength,
    added: t2tLength - grch38Ungapped,
    patches: role(grch38, 'fix-patch').count + role(grch38, 'novel-patch').count,
    mostAdded: perChrom.reduce((a, b) => (b.bases > a.bases ? b : a)),
    perChrom,
  };
};

const chromosomes = (snap) => {
  const list = nuclear(snap.assembly.grch38.chromosomes);
  const longest = list.reduce((a, b) => (b.length > a.length ? b : a));
  const shortest = list.reduce((a, b) => (b.length < a.length ? b : a));
  return `Chromosome ${longest.chrom} spans ${exact(longest.length)} bp in GRCh38. Chromosome ${shortest.chrom} is the shortest, with ${exact(shortest.length)} bp`;
};

const gaps = (snap) => {
  const n = assemblyNumbers(snap);
  return `GRCh38 leaves ${exact(n.grch38N)} bases of its chromosomes as N, which is ${pct(n.grch38N / n.grch38Length)} of their length`;
};

const scaffolds = (snap) => {
  const { grch38 } = snap.assembly;
  return `${grch38.name} also has ${exact(role(grch38, 'alt-scaffold').count)} alternate loci in ${grch38.altLoci} regions and ${exact(assemblyNumbers(snap).patches)} patches`;
};

const t2t = (snap) => {
  const n = assemblyNumbers(snap);
  return `T2T-CHM13 sequences ${exact(n.added)} more bases than GRCh38. Chromosome ${n.mostAdded.chrom} accounts for ${exact(n.mostAdded.bases)} of them`;
};

const gcOf = (c) => (c.C + c.G) / (c.A + c.C + c.G + c.T);

export const sequenceNumbers = (snap) => {
  const list = nuclear(snap.sequence.chromosomes);
  const acgt = list.reduce((n, c) => n + c.A + c.C + c.G + c.T, 0);
  const C = sum(list, 'C');
  const G = sum(list, 'G');
  const ranked = list.map((c) => ({ chrom: c.chrom, gc: gcOf(c) })).sort((a, b) => b.gc - a.gc);
  return {
    acgt,
    gc: (C + G) / acgt,
    cpgOe: sum(list, 'cpg') / ((C * G) / acgt),
    g4: list.reduce((n, c) => n + c.g4.plus + c.g4.minus, 0),
    richest: ranked[0],
    poorest: ranked.at(-1),
  };
};

const composition = (snap) => {
  const n = sequenceNumbers(snap);
  return `The GC content of GRCh38 is ${pct(n.gc)}. It is highest on chromosome ${n.richest.chrom}, with ${pct(n.richest.gc)}, and lowest on chromosome ${n.poorest.chrom}, with ${pct(n.poorest.gc)}`;
};

const cpg = (snap) => `CpG occurs at ${pct(sequenceNumbers(snap).cpgOe)} of the rate that the C and G content predicts`;

const motifs = (snap) => {
  const runs = Object.entries(snap.sequence.homopolymers).map(([base, r]) => ({ base, ...r }));
  const longest = runs.reduce((a, b) => (b.length > a.length ? b : a));
  return `GRCh38 has ${exact(sequenceNumbers(snap).g4)} G-quadruplex motifs. The longest run of one base is ${longest.length} ${longest.base} on chromosome ${longest.chrom}`;
};

const transposons = (snap) => {
  const { acgt } = sequenceNumbers(snap);
  const { rmsk } = snap.repeats;
  const l1 = rmsk.families.find((f) => f.family === 'L1');
  return `RepeatMasker marks ${pct(rmsk.total.bp / acgt)} of GRCh38's sequenced bases as repeats. L1 elements cover ${pct(l1.bp / acgt)}`;
};

const alu = (snap) => {
  const { alu: a, l1hs, families } = snap.repeats.rmsk;
  const total = families.find((f) => f.family === 'Alu').count;
  return `GRCh38 has ${exact(total)} Alu copies, of which ${exact(a.AluY.count)} are in AluY, the youngest subfamily. It has ${exact(l1hs.count)} L1HS copies, of which ${exact(l1hs.fullLength)} are at least 6 kb long`;
};

const segdups = (snap) => {
  const { superDups } = snap.repeats;
  const covered = Object.values(superDups.covered).reduce((a, b) => a + b, 0);
  return `Segmental duplications cover ${exact(covered)} bases, or ${pct(covered / sequenceNumbers(snap).acgt)} of GRCh38. ${exact(superDups.kinds.inter)} of ${exact(superDups.pairs)} pairs are on different chromosomes`;
};

const tandem = (snap) => {
  const { units, motifs: top } = snap.repeats.tandem;
  return `Tandem Repeats Finder calls ${exact(units.reduce((n, u) => n + u.count, 0))} tandem repeats. The most frequent units are ${top[0].motif} and ${top[1].motif}`;
};

export const codingCounts = (snap) => [
  { source: 'GENCODE', n: snap.genes.genes.byType.protein_coding },
  { source: 'NCBI Gene', n: snap.catalogs.geneInfo.types['protein-coding'] },
  { source: 'HGNC', n: snap.catalogs.hgnc.locusGroups['protein-coding gene'] },
  { source: 'MANE Select', n: snap.catalogs.mane.select },
];

const genecount = (snap) => {
  const list = codingCounts(snap);
  const lo = list.reduce((a, b) => (b.n < a.n ? b : a));
  const hi = list.reduce((a, b) => (b.n > a.n ? b : a));
  return `The catalogs count from ${exact(lo.n)} protein-coding genes (${lo.source}) to ${exact(hi.n)} (${hi.source})`;
};

const perMb = (v) => (v >= 100 ? exact(v) : v.toFixed(1));

export const geneDensity = (snap) => nuclear(snap.sequence.chromosomes)
  .filter((c) => snap.genes.genes.byChrom[c.chrom])
  .map((c) => ({ chrom: c.chrom, genes: snap.genes.genes.byChrom[c.chrom].protein_coding ?? 0, perMb: ((snap.genes.genes.byChrom[c.chrom].protein_coding ?? 0) / (c.A + c.C + c.G + c.T)) * 1e6 }));

const density = (snap) => {
  const list = geneDensity(snap);
  const dense = list.reduce((a, b) => (b.perMb > a.perMb ? b : a));
  const sparse = list.reduce((a, b) => (b.perMb < a.perMb ? b : a));
  return `Chromosome ${dense.chrom} has ${perMb(dense.perMb)} protein-coding genes per sequenced megabase, and chromosome ${sparse.chrom} has ${perMb(sparse.perMb)}`;
};

const genesize = (snap) => {
  const { spans } = snap.genes;
  return `The median protein-coding gene spans ${exact(spans.pc.summary.median)} bp. The longest, ${spans.longest[0].name}, spans ${exact(spans.longest[0].span)} bp`;
};

const exons = (snap) => {
  const { mane } = snap.genes;
  return `A MANE Select transcript has a median of ${mane.exons.summary.median} exons. ${mane.exons.top[0].name} has the most, ${mane.exons.top[0].exons}, and ${exact(mane.singleExon)} transcripts have one`;
};

const territory = (snap) => {
  const t = snap.genes.territory;
  const { acgt } = sequenceNumbers(snap);
  return `Coding sequence covers ${pct(t.cds / acgt)} of GRCh38. Exons of all genes cover ${pct((t.cds + t.utr + t.ncExon) / acgt)}, and introns cover ${pct(t.intron / acgt)}`;
};

const isoforms = (snap) => {
  const iso = snap.genes.isoforms;
  return `Protein-coding genes have a median of ${iso.summary.median} GENCODE transcripts. ${iso.top[0].name} has the most, ${exact(iso.top[0].n)}`;
};

const names = (snap) => {
  const { hgnc } = snap.catalogs;
  return `HGNC has approved ${exact(hgnc.approved)} gene symbols. It changed ${hgnc.spreadsheet.count} symbols that spreadsheets read as dates`;
};

const pseudogenes = (snap) => {
  const { hgnc } = snap.catalogs;
  const [a, b] = hgnc.pseudoParents;
  return `HGNC names ${exact(hgnc.locusGroups.pseudogene)} pseudogenes. ${a.parent} has the most, ${exact(a.n)}, and ${b.parent} has ${exact(b.n)}`;
};

const immune = (snap) => {
  const { V, D, J } = snap.genes.immune.IGH;
  return `${V} IGHV, ${D} IGHD and ${J} IGHJ segments can form ${exact(V * D * J)} heavy-chain V-D-J combinations before junctional diversity`;
};

const splicing = (snap) => {
  const c = snap.sequence.mane.classes;
  const total = Object.values(c).reduce((a, b) => a + b, 0);
  return `${pct(c['GT-AG'] / total)} of MANE Select introns start with GT and end with AG. ${exact(c['GC-AG'])} start with GC and end with AG, and ${exact(c['AT-AC'])} ${c['AT-AC'] === 1 ? 'starts' : 'start'} with AT and ${c['AT-AC'] === 1 ? 'ends' : 'end'} with AC`;
};

const translation = (snap) => {
  const { kozak, stops, coding } = snap.sequence.mane;
  const [a, c, g, t] = kozak[3];
  return `${pct((a + g) / (a + c + g + t))} of MANE coding sequences have a purine three bases before the start codon. ${pct(stops.TGA / coding)} end with TGA`;
};

const STOP_CODONS = new Set([48, 50, 56]);

export const senseCodons = (counts) => counts.map((n, i) => ({ codon: codonOf(i), n })).filter((_, i) => !STOP_CODONS.has(i));

export const trnaPairs = (counts, anticodons) => {
  const sense = senseCodons(counts);
  const total = sense.reduce((s, c) => s + c.n, 0);
  return sense.map(({ codon, n }) => {
    const aa = AA3[GENETIC_CODE[codon]];
    const anticodon = reverseComplement(codon);
    return {
      codon, aa, anticodon, perK: (n / total) * 1000, copies: anticodons[`${aa}-${anticodon}`] ?? 0,
    };
  });
};

const codons = (snap) => {
  const sense = senseCodons(snap.sequence.mane.codons);
  const total = sense.reduce((s, c) => s + c.n, 0);
  const top = sense.reduce((a, b) => (b.n > a.n ? b : a));
  const rare = sense.reduce((a, b) => (b.n < a.n ? b : a));
  const perK = (n) => ((n / total) * 1000).toFixed(1);
  return `${top.codon} is the most used codon, with ${perK(top.n)} per thousand. ${rare.codon} is the least used sense codon, with ${perK(rare.n)}`;
};

export const proteinLabel = (p) => {
  const genes = String(p.gene ?? '').split(/;\s*/).filter(Boolean);
  if (!genes.length) return p.acc;
  return genes.length === 1 ? genes[0] : `${genes[0]} and ${genes.length - 1} more`;
};

const proteome = (snap) => {
  const P = snap.proteins;
  const [top] = P.longest;
  return `UniProt ${P.release} lists ${exact(P.count)} reviewed human proteins. The median length is ${exact(P.lengths.summary.median)} residues, and the longest, ${proteinLabel(top)}, has ${exact(top.length)}`;
};

const structures = (snap) => {
  const { count, pdb } = snap.proteins;
  return `${exact(pdb.withAny)} reviewed human proteins (${pct(pdb.withAny / count)}) have at least one PDB structure. ${proteinLabel(pdb.top[0])} is in the most PDB entries, ${exact(pdb.top[0].n)}`;
};

const membrane = (snap) => {
  const { transmem, signal } = snap.proteins;
  return `${exact(transmem.proteins)} proteins cross a membrane, ${exact(transmem.counts[1])} of them once and ${exact(transmem.counts[7])} seven times. ${exact(signal)} have a signal peptide`;
};

const domains = (snap) => {
  const { count, pfam } = snap.proteins;
  const [top] = pfam.top;
  return `${pct(pfam.withAny / count)} of reviewed human proteins have a Pfam domain. The most common is ${top.short} (${top.id}), in ${exact(top.n)} proteins`;
};

export const proteomeResidues = (snap) => snap.proteins.lengths.summary.mean * snap.proteins.lengths.summary.n;

const modifications = (snap) => {
  const { disorder, ptm } = snap.proteins;
  return `${pct(disorder.residues / proteomeResidues(snap))} of residues are in disordered regions. UniProt lists ${exact(ptm.phosphoS)} phosphoserines, ${exact(ptm.phosphoT)} phosphothreonines and ${exact(ptm.phosphoY)} phosphotyrosines`;
};

const targets = (snap) => {
  const { count, levels } = snap.targets;
  return `Pharos counts ${exact(levels.Tclin)} targets of approved drugs (Tclin) among ${exact(count)} human proteins. ${exact(levels.Tdark)} proteins are Tdark`;
};

const specificity = (snap) => {
  const { hpa } = snap.expression;
  const [a, b] = hpa.enriched;
  return `HPA calls ${exact(hpa.specificity['Tissue enriched'])} genes tissue enriched. The tissues with the most are ${a.tissue}, with ${exact(a.n)}, and ${b.tissue}, with ${exact(b.n)}`;
};

export const gtexTissues = (snap) => {
  const { gtex } = snap.expression;
  return gtex.tissues.map((id, i) => ({
    ...(gtex.sites.find((s) => s.id === id) ?? { id, name: id }),
    expressed: gtex.expressed[i],
    specific: gtex.specific?.[i] ?? null,
    index: i,
  }));
};

const gtex = (snap) => {
  const list = gtexTissues(snap);
  const most = list.reduce((a, b) => (b.expressed > a.expressed ? b : a));
  const least = list.reduce((a, b) => (b.expressed < a.expressed ? b : a));
  return `In GTEx ${snap.expression.gtex.release}, ${exact(most.expressed)} genes reach a median of 1 TPM in ${most.name}, the most of any tissue. ${least.name} has the fewest, ${exact(least.expressed)}`;
};

export const plasmaLevel = (p, pick = Math.max) => pick(...[p.im, p.ms].filter((v) => v !== null && v !== undefined));

const plasma = (snap) => {
  const { blood } = snap.expression.hpa;
  const [top] = blood.top;
  return `The plasma levels of ${exact(blood.proteins)} proteins in HPA are between ${perLiter(plasmaLevel(blood.lowest, Math.min))} for ${blood.lowest.gene} and ${perLiter(plasmaLevel(top))} for ${top.gene}`;
};

const interactions = (snap) => {
  const { version, edges, proteins, hubs } = snap.networks;
  return `STRING ${version} links ${exact(proteins.high)} human proteins by ${exact(edges.high)} interactions scored 0.7 or more. ${hubs[0].name} has the most partners, ${exact(hubs[0].degree)}`;
};

const pathways = (snap) => {
  const R = snap.pathways;
  const [top] = R.topLevel;
  return `Reactome ${R.release} places ${exact(R.proteins)} human proteins in ${exact(R.pathways)} pathways. ${top.name} is the largest of ${R.topLevel.length} top-level pathways, with ${exact(top.proteins)} proteins`;
};

export const goTotals = (snap) => {
  const groups = Object.values(snap.ontology.byAspect);
  const total = groups.reduce((n, g) => n + Object.values(g).reduce((a, b) => a + b, 0), 0);
  return { total, electronic: groups.reduce((n, g) => n + g.electronic, 0) };
};

const ontology = (snap) => {
  const { total, electronic } = goTotals(snap);
  const { proteins, types } = snap.ontology;
  const others = Object.values(types).reduce((a, b) => a + b, 0) - proteins;
  return `GO holds ${exact(total)} annotations of ${exact(proteins)} human proteins and ${exact(others)} other gene products. ${pct(electronic / total)} of the annotations are electronic (IEA)`;
};

const ccres = (snap) => {
  const { count, classes } = snap.regulation.ccre;
  const bp = Object.values(classes).reduce((n, c) => n + c.bp, 0);
  return `ENCODE's registry lists ${exact(count)} candidate cis-regulatory elements, which cover ${pct(bp / sequenceNumbers(snap).acgt)} of GRCh38. ${exact(classes.dELS.count)} of them are distal enhancer-like`;
};

const cpgislands = (snap) => {
  const { count, bp, promoters } = snap.regulation.cpg;
  return `${exact(count)} CpG islands cover ${pct(bp / sequenceNumbers(snap).acgt)} of GRCh38. ${pct(promoters.inIsland / promoters.tss)} of MANE Select transcripts start inside an island`;
};

const trna = (snap) => {
  const pairs = trnaPairs(snap.sequence.mane.codons, snap.trnas.anticodons);
  return `GtRNAdb lists ${exact(snap.trnas.genes)} high-confidence tRNA genes. ${pairs.filter((p) => !p.copies).length} of the ${pairs.length} sense codons have no gene with an exactly pairing anticodon`;
};

const encode = (snap) => {
  const { total, assays } = snap.encode;
  return `ENCODE has released ${exact(total)} human experiments. The most common assay is ${assays[0].name}, with ${exact(assays[0].n)}`;
};

const mito = (snap) => {
  const { genes, variants } = snap.structure.mito;
  const kinds = (k) => genes.filter((g) => g.kind === k).length;
  const length = snap.sequence.chromosomes.find((c) => c.chrom === 'MT').length;
  return `The mitochondrial genome's ${exact(length)} bp hold ${genes.length} genes, ${kinds('protein')} for proteins, ${kinds('tRNA')} for tRNAs and ${kinds('rRNA')} for rRNAs. gnomAD finds variants at ${exact(variants.positions)} positions`;
};

const censat = (snap) => {
  const { total, classes, arrays } = snap.structure.censat;
  const top = arrays.hor.reduce((a, b) => (b.bp > a.bp ? b : a));
  return `T2T-CHM13 has ${bases(total)} of satellite arrays. ${bases(classes.hor)} are active α-satellite HORs, and chromosome ${top.chrom} has the most, ${bases(top.bp)}`;
};

const sexchrom = (snap) => {
  const by = snap.genes.genes.byChrom;
  const y = snap.assembly.t2t.chromosomes.find((c) => c.chrom === 'Y').length;
  const sat = Object.values(snap.structure.censat.byChrom.Y ?? {}).reduce((a, b) => a + b, 0);
  return `Chromosome X has ${exact(by.X.protein_coding)} protein-coding genes and Y has ${exact(by.Y.protein_coding)}. Satellite arrays make up ${pct(sat / y)} of the T2T-CHM13 Y chromosome`;
};

const dbsnp = (snap) => {
  const d = snap.variation.dbsnp;
  return `dbSNP build ${d.build} holds ${exact(d.total)} reference SNP records from ${exact(d.ss.total)} submitted variants. ${exact(d.status['Live RS'])} of the records are live`;
};

const sv = (snap) => {
  const c = snap.variation.sv.classes;
  return `dbVar's non-redundant sets hold ${exact(c.deletion)} deletions, ${exact(c.insertion)} insertions and ${exact(c.duplication)} duplications on GRCh38`;
};

const constraint = (snap) => {
  const { gnomad, byDosage } = snap.constraint;
  return `${exact(gnomad.below06)} of ${exact(gnomad.genes)} genes in gnomAD v4.1 have a LOEUF below 0.6. The median LOEUF of ClinGen haploinsufficient genes is ${byDosage.sufficient.median.toFixed(2)}`;
};

const dosage = (snap) => {
  const { hi, ts } = snap.constraint.dosage;
  return `ClinGen finds sufficient evidence of haploinsufficiency for ${exact(hi[3] ?? 0)} genes and of triplosensitivity for ${exact(ts[3] ?? 0)}`;
};

const PLP = ['Pathogenic', 'Pathogenic/Likely pathogenic', 'Likely pathogenic'];
const total = (list) => list.reduce((a, b) => a + b, 0);

export const titv = (channels) => {
  const ti = total(channels.slice(32, 48)) + total(channels.slice(64, 80));
  return ti / (total(channels) - ti);
};

const clinvar = (snap) => {
  const { records, classes } = snap.clinvar;
  const plp = total(PLP.map((k) => classes[k] ?? 0));
  return `ClinVar's GRCh38 file lists ${exact(records)} variants. ${pct(classes['Uncertain significance'] / records)} are of uncertain significance, and ${pct(plp / records)} are pathogenic or likely pathogenic`;
};

const review = (snap) => {
  const panel = total(Object.values(snap.clinvar.stars).map((s) => s[3]));
  const groups = Object.entries(snap.clinvarTable.submitters).filter(([k]) => k !== 'bins').map(([, v]) => v);
  return `Expert panels have reviewed ${exact(panel)} ClinVar variants. ${pct(total(groups.map((g) => g[0])) / total(groups.map(total)))} of classified variants have one submitter`;
};

const growth = (snap) => {
  const { points } = snap.clinvarGrowth;
  const [first, last] = [points[0], points.at(-1)];
  const fold = last.classes['Uncertain significance'] / first.classes['Uncertain significance'];
  return `ClinVar grew from ${exact(first.records)} variants in ${longDate(first.release.slice(0, 7))} to ${exact(last.records)} in ${longDate(last.release.slice(0, 7))}. It now has ${fold.toFixed(1)} times as many variants of uncertain significance`;
};

const kindShare = (lollipop, kind) => total(lollipop.up.filter((r) => r[1] === kind).map((r) => r[2])) / total(lollipop.up.map((r) => r[2]));

const lollipops = (snap) => {
  const l = snap.clinvarTable.lollipops;
  return `${pct(kindShare(l.BRCA1, 'truncating'))} of BRCA1's P/LP variants placed on the protein truncate it. In MYH7, ${pct(kindShare(l.MYH7, 'missense'))} are missense`;
};

const spectrum = (snap) => {
  const s = snap.clinvar.spectrum;
  return `P/LP SNVs in ClinVar have ${titv(s.plp).toFixed(2)} transitions per transversion, and B/LB SNVs have ${titv(s.blb).toFixed(2)}`;
};

const validity = (snap) => {
  const v = snap.validity;
  return `ClinGen has curated ${exact(v.curations)} gene-disease pairs in ${exact(v.genes)} genes. ${exact(v.classes.Definitive ?? 0)} are definitive, and ${exact((v.classes.Disputed ?? 0) + (v.classes.Refuted ?? 0))} are disputed or refuted`;
};

const cnvregions = (snap) => {
  const r = snap.regions;
  return `ClinGen has curated ${exact(r.regions)} genomic regions. ${exact(r.hi[3] ?? 0)} are haploinsufficient and ${exact(r.ts[3] ?? 0)} are triplosensitive`;
};

const expansions = (snap) => {
  const e = snap.expansions;
  return `STRchive lists ${exact(e.loci.length)} disease-linked tandem repeat loci, ${exact(e.evidence.Definitive ?? 0)} of them with definitive evidence. ${exact(e.loci.filter((l) => l.year >= 2015).length)} were found in 2015 or later`;
};

const hpo = (snap) => {
  const h = snap.hpo;
  const top = h.systems[0];
  return `HPO annotates ${exact(h.diseases)} rare diseases, with a median of ${h.perDisease.median} phenotype terms. ${pct(top.diseases / h.diseases)} of the diseases involve ${/^Abnormality of /.test(top.name) ? top.name.replace(/^Abnormality of /, '') : top.name.toLowerCase()}`;
};

const orphanet = (snap) => {
  const { prevalence, ages } = snap.orphanet;
  if (!prevalence.disorders) return 'The Orphanet data did not load';
  return `${exact(prevalence.classes['<1 / 1 000 000'] ?? 0)} of ${exact(prevalence.disorders)} Orphanet disorders affect fewer than 1 in a million people. ${exact(ages.onset.Neonatal ?? 0)} can start in the newborn period`;
};

const gtr = (snap) => {
  const g = snap.gtr;
  return `The Genetic Testing Registry lists ${exact(g.tests)} current tests from ${exact(g.labs)} laboratories. ${pct(g.genesPerTest.counts[1] / g.tests)} of the tests cover one gene`;
};

const therapy = (snap) => {
  const { fda } = snap;
  const known = new Map(GENE_THERAPIES.map((g) => [g.trade, g]));
  const present = fda.filter((p) => known.has(p.trade));
  return `FDA lists ${exact(fda.length)} approved cell and gene therapy products. ${exact(present.length)} of them deliver or modify genes, and ${exact(present.filter((p) => known.get(p.trade).group === 'AAV').length)} of these use AAV vectors`;
};

const diagnosticYield = () => {
  const of = (key) => DIAGNOSTIC_YIELD.find((y) => y.key === key).value;
  return `Genome sequencing diagnosed ${of('wgs')}% of children with a suspected genetic disease. Exome sequencing diagnosed ${of('wes')}% and microarray ${of('cma')}%`;
};

const prenatal = () => {
  const t21 = CFDNA_SCREENING.find((s) => s.condition === 'Trisomy 21');
  return `Cell-free DNA screening detects ${t21.detection}% of trisomy 21 pregnancies with a false-positive rate of ${t21.fpr}%`;
};

const ancestry = (snap) => {
  const initial = snap.ancestry.stages.initial;
  const all = total(Object.values(initial));
  return `${pct(initial.European / all)} of GWAS discovery participants in the GWAS Catalog are listed as European, and ${pct((initial['African American or Afro-Caribbean'] ?? 0) / all)} as African American or Afro-Caribbean`;
};

const ancient = (snap) => {
  const a = snap.ancient;
  return `The AADR ${a.version} holds ${exact(a.individuals)} ancient individuals. The oldest, ${a.oldest.id} from ${a.oldest.place}, is dated to ${exact(a.oldest.age)} years before present`;
};

const panels = (snap) => {
  const { panel } = snap.igsr;
  return `The 1000 Genomes 30x set holds ${exact(panel.samples)} genomes from ${exact(panel.populations.length)} populations. gnomAD v4 pools ${exact(GNOMAD_V4.people)} people`;
};

const assemblies = (snap) => {
  const a = snap.assemblies;
  const year = Object.keys(a.byYear).sort().at(-1);
  return `NCBI lists ${exact(a.total)} human genome assemblies, of which ${exact(total(Object.values(a.byYear[year])))} were released in ${year}. The longest contig N50 is ${bases(a.best.n50)}`;
};

const perTumor = (v) => (v < 10 ? v.toFixed(1) : exact(v));
const extremes = (shares) => {
  const entries = Object.entries(shares);
  const [minGroup, min] = entries.reduce((a, b) => (b[1] < a[1] ? b : a));
  const [maxGroup, max] = entries.reduce((a, b) => (b[1] > a[1] ? b : a));
  return {
    minGroup, min, maxGroup, max,
  };
};

export const tcgaShares = (snap) => {
  const { genes, projects, mutated } = snap.gdc.tcga;
  return genes.flatMap((gene) => projects.filter((p) => p.tested > 0).map((p) => {
    const n = mutated[gene]?.[p.project] ?? 0;
    return {
      gene, project: p.project, name: p.name, n, tested: p.tested, share: n / p.tested,
    };
  }));
};

export const exomeBurden = (snap) => snap.intogen.cohorts.burden.map((row) => {
  const exomes = row.cohorts.filter((c) => c.platform === 'WXS');
  const samples = exomes.reduce((n, c) => n + c.samples, 0);
  return {
    cancer: row.cancer, name: row.name, cohorts: exomes.length, samples, perTumor: samples ? exomes.reduce((n, c) => n + c.perSample * c.samples, 0) / samples : null,
  };
}).filter((r) => r.perTumor !== null);

const drivers = (snap) => {
  const d = snap.intogen.drivers;
  return `IntOGen calls ${exact(d.genes)} genes cancer drivers across ${exact(d.cancerTypes)} cancer types. ${d.top[0].gene} is a driver in ${exact(d.top[0].types)} of them`;
};

const tcga = (snap) => {
  const cells = tcgaShares(snap);
  const best = cells.reduce((a, b) => (b.share > a.share ? b : a));
  return `${best.gene} has a somatic mutation in ${pct(best.share)} of TCGA ${best.name} cases, the highest share among ${snap.gdc.tcga.genes.length} drivers and ${new Set(cells.map((c) => c.project)).size} projects`;
};

const burden = (snap) => {
  const rows = exomeBurden(snap);
  const low = rows.reduce((a, b) => (b.perTumor < a.perTumor ? b : a));
  const high = rows.reduce((a, b) => (b.perTumor > a.perTumor ? b : a));
  return `Exome cohorts in IntOGen average ${perTumor(low.perTumor)} mutations per tumor in ${low.name} and ${perTumor(high.perTumor)} in ${high.name}`;
};

const somatic = (snap) => `The GDC holds ${exact(snap.gdc.cases)} cases from ${exact(snap.gdc.projects)} projects. ClinVar lists ${exact(total(Object.values(snap.clinvar.oncogenicity)))} somatic oncogenicity classifications`;

const cpic = (snap) => {
  const { levels, byGene } = snap.cpic.pairs;
  const withA = byGene.filter((g) => g.levels.A);
  const top = withA.reduce((a, b) => (b.levels.A > a.levels.A ? b : a));
  return `CPIC rates ${exact(levels.A)} gene-drug pairs level A, across ${exact(withA.length)} genes. ${top.gene} has the most, ${exact(top.levels.A)}`;
};

const phenotypes = (snap) => {
  const widest = snap.cpic.phenotypes.genes.map((g) => ({ gene: g.gene, ...extremes(g.shares) })).reduce((a, b) => (b.max - b.min > a.max - a.min ? b : a));
  return `In CPIC's tables, ${pct(widest.min)} of the ${widest.minGroup} group and ${pct(widest.max)} of the ${widest.maxGroup} group have a predicted high-risk ${widest.gene} phenotype`;
};

const cyp2d6 = (snap) => {
  const c = snap.cpic.cyp2d6;
  const poor = Object.fromEntries(Object.entries(c.phenotypes).filter(([, p]) => p['Poor Metabolizer'] !== undefined).map(([group, p]) => [group, p['Poor Metabolizer']]));
  const e = extremes(poor);
  return `CPIC lists ${exact(c.alleles)} CYP2D6 alleles. The share of predicted poor metabolizers is between ${pct(e.min)} in the ${e.minGroup} group and ${pct(e.max)} in the ${e.maxGroup} group`;
};

const fdalabels = (snap) => {
  const f = snap.fdaPgx;
  const oncology = f.areas.find((a) => a.area === 'Oncology')?.rows ?? 0;
  return `FDA's biomarker table pairs ${exact(f.drugs)} drugs with ${exact(f.biomarkers)} biomarkers in ${exact(f.rows)} rows. ${pct(oncology / f.rows)} of the rows are in oncology`;
};

const clinpgx = (snap) => {
  const a = snap.clinpgx.annotations;
  return `ClinPGx holds ${exact(a.annotations)} clinical annotations. ${exact(a.levels['1A'] ?? 0)} have level 1A and ${exact(a.levels[3] ?? 0)} have level 3`;
};

const sentence = (s) => `${s[0].toUpperCase()}${s.slice(1)}`;
const inline = (s) => (/^[A-Z][a-z]/.test(s) ? `${s[0].toLowerCase()}${s.slice(1)}` : s);
const shareOf = (counts, key) => counts[key] / total(Object.values(counts));

const manhattan = (snap) => {
  const g = snap.gwas;
  return `The GWAS Catalog holds ${exact(g.associations)} associations from ${exact(g.studies)} studies. ${pct(g.significant / g.associations)} of the associations reach p < 5×10⁻⁸`;
};

const gwasgrowth = (snap) => {
  const years = Object.entries(snap.gwas.byYear);
  const [top, peak] = years.reduce((a, b) => (b[1].associations > a[1].associations ? b : a));
  const [base, then] = years.find(([y]) => Number(y) === Number(top) - 10) ?? years[0];
  return `Studies published in ${top} report ${exact(peak.associations)} catalog associations, ${Math.round(peak.associations / then.associations)} times as many as those published in ${base}`;
};

const gwastraits = (snap) => {
  const [trait] = snap.gwas.topTraits;
  const [gene] = snap.gwas.topGenes;
  return `${sentence(trait.trait)} is the trait with the most catalog associations, ${exact(trait.n)}. ${gene.gene} is the gene with the most, ${exact(gene.n)}`;
};

const effects = (snap) => {
  const e = snap.gwas.effects;
  const above = total(e.counts.filter((_, i) => e.orEdges[i] >= 2).flat());
  return `Among ${exact(e.n)} disease associations with odds ratios, the median OR is ${e.median.toFixed(2)}. ${pct(above / e.n)} have an OR of 2 or more`;
};

const pgs = (snap) => {
  const p = snap.pgs;
  return `The PGS Catalog holds ${exact(p.catalog.scores)} scores for ${exact(p.catalog.traits)} traits. The median score uses ${exact(p.variants.median)} variants`;
};

const pgsancestry = (snap) => {
  const { gwas, evaluation } = snap.pgs.ancestry;
  return `${pct(shareOf(gwas, 'European'))} of individuals in the source GWAS of polygenic scores are listed as European. In evaluations, the share is ${pct(shareOf(evaluation, 'European'))}`;
};

const pgsperformance = (snap) => {
  const { auroc, r2 } = snap.pgs.performance;
  return `The median reported AUROC of polygenic scores is ${auroc.median.toFixed(3)}, across ${exact(auroc.n)} evaluations. The median R² is ${r2.median.toFixed(2)}`;
};

const heritability = (snap) => {
  const { eur } = snap.panukb;
  return `The median SNP heritability of ${exact(eur.passing)} UK Biobank traits in European-ancestry people is ${eur.median.toFixed(2)}. The highest is ${eur.top[0].h2.toFixed(2)}, for ${inline(eur.top[0].description)}`;
};

const orthologs = (snap) => {
  const { genes, species } = snap.orthologs.vertebrates;
  const [top] = species;
  const fish = species.find((s) => s[0] === '7955') ?? species.at(-1);
  return `NCBI lists orthologs of human protein-coding genes in ${exact(species.length)} species. ${top[1]} has orthologs of ${pct(top[4] / genes)} of the genes, and ${fish[1]} has orthologs of ${pct(fish[4] / genes)}`;
};

const depth = (snap) => {
  const { nodes, none } = snap.orthologs.depth;
  const deepest = nodes.at(-1);
  return `${exact(deepest.genes)} human protein-coding genes have orthologs as distant as ${deepest.name}. ${exact(none.genes)} have none in any species of the two sources`;
};

const models = (snap) => {
  const m = snap.orthologs.models;
  const fly = m.species.find((s) => s.taxon === '7227') ?? m.species.at(-1);
  return `${fly.name} has orthologs of ${pct(fly.genes / m.genes)} of human protein-coding genes and of ${pct(fly.disease / m.disease)} of ClinGen disease genes`;
};

const identity = (snap) => {
  const { species } = snap.compara;
  const of = (key) => species.find((s) => s.species === key);
  const [ape, mouse] = [of('pan_troglodytes') ?? species[0], of('mus_musculus') ?? species.at(-1)];
  return `The median identity of one-to-one orthologs is ${ape.median}% in ${ape.name} and ${mouse.median}% in ${mouse.name}, two of ${exact(species.length)} Ensembl species`;
};

const eukaryotes = (snap) => {
  const { total: n, points } = snap.eukaryotes;
  const human = points.find((p) => p[3] === 'Homo sapiens');
  return `Of ${exact(n)} annotated eukaryote reference genomes, ${exact(points.filter((p) => p[1] > human[1]).length)} list more protein-coding genes than the human genome, which has ${exact(human[1])}`;
};

const primates = (snap) => {
  const p = snap.primates;
  const best = p.points.reduce((a, b) => (b[1] > a[1] ? b : a));
  return `NCBI holds ${exact(p.total)} assemblies of ${exact(p.species)} non-human primate species. ${p.names[best[3]]} has the longest contig N50, ${bases(best[1])}`;
};

const conservation = (snap) => {
  const c = snap.conservation;
  const genome = total(Object.values(c.byChrom).map((v) => v.length));
  const share = (k) => pct(c.classes[k].conserved / c.classes[k].bases);
  return `phastCons marks ${pct(c.bases / genome)} of GRCh38 as conserved across 470 mammals. The share is ${share('cds')} of coding bases and ${share('intergenic')} of intergenic bases`;
};

const zoonomia = () => `At least ${ZOONOMIA.constrainedShare}% of the human genome is constrained across ${ZOONOMIA.species} mammals. ${ZOONOMIA.outsideCoding}% of the significantly constrained bases are outside coding exons`;

const mutation = () => {
  const [father, mother] = DE_NOVO.slopes;
  return `Children in ${exact(DE_NOVO.trios)} Icelandic trios have ${father.value} more de novo mutations for each year of the father's age. For each year of the mother's age, they have ${mother.value} more`;
};

const archaic = () => {
  const best = ARCHAIC_GENOMES.reduce((a, b) => (b.coverage > a.coverage ? b : a));
  const neandertal = ARCHAIC_ANCESTRY.find((a) => a.label === 'Non-Africans outside Oceania');
  return `The ${best.name.split(',')[0]} genome has ${best.coverage}-fold coverage. Non-Africans outside Oceania have ${neandertal.lo}% to ${neandertal.hi}% Neandertal DNA`;
};

const apes = () => `Complete ape genomes leave ${APE_GENOMES.unaligned[0]}% to ${APE_GENOMES.unaligned[1]}% of each genome outside a one-to-one alignment with human. ${APE_GENOMES.gapless} of their chromosomes are gapless`;

export const findings = (snap) => ({
  orthologs: orthologs(snap),
  depth: depth(snap),
  models: models(snap),
  identity: identity(snap),
  eukaryotes: eukaryotes(snap),
  primates: primates(snap),
  conservation: conservation(snap),
  zoonomia: zoonomia(),
  mutation: mutation(),
  archaic: archaic(),
  apes: apes(),
  manhattan: manhattan(snap),
  gwasgrowth: gwasgrowth(snap),
  gwastraits: gwastraits(snap),
  effects: effects(snap),
  pgs: pgs(snap),
  pgsancestry: pgsancestry(snap),
  pgsperformance: pgsperformance(snap),
  heritability: heritability(snap),
  drivers: drivers(snap),
  tcga: tcga(snap),
  burden: burden(snap),
  somatic: somatic(snap),
  cpic: cpic(snap),
  phenotypes: phenotypes(snap),
  cyp2d6: cyp2d6(snap),
  fdalabels: fdalabels(snap),
  clinpgx: clinpgx(snap),
  ancestry: ancestry(snap),
  ancient: ancient(snap),
  panels: panels(snap),
  assemblies: assemblies(snap),
  hpo: hpo(snap),
  orphanet: orphanet(snap),
  gtr: gtr(snap),
  therapy: therapy(snap),
  yield: diagnosticYield(),
  prenatal: prenatal(),
  clinvar: clinvar(snap),
  review: review(snap),
  growth: growth(snap),
  lollipops: lollipops(snap),
  spectrum: spectrum(snap),
  validity: validity(snap),
  cnvregions: cnvregions(snap),
  expansions: expansions(snap),
  dbsnp: dbsnp(snap),
  sv: sv(snap),
  constraint: constraint(snap),
  dosage: dosage(snap),
  mito: mito(snap),
  censat: censat(snap),
  sexchrom: sexchrom(snap),
  ccres: ccres(snap),
  cpgislands: cpgislands(snap),
  trna: trna(snap),
  encode: encode(snap),
  interactions: interactions(snap),
  pathways: pathways(snap),
  ontology: ontology(snap),
  proteome: proteome(snap),
  structures: structures(snap),
  membrane: membrane(snap),
  domains: domains(snap),
  modifications: modifications(snap),
  targets: targets(snap),
  specificity: specificity(snap),
  gtex: gtex(snap),
  plasma: plasma(snap),
  splicing: splicing(snap),
  translation: translation(snap),
  codons: codons(snap),
  genecount: genecount(snap),
  density: density(snap),
  genesize: genesize(snap),
  exons: exons(snap),
  territory: territory(snap),
  isoforms: isoforms(snap),
  names: names(snap),
  pseudogenes: pseudogenes(snap),
  immune: immune(snap),
  transposons: transposons(snap),
  alu: alu(snap),
  segdups: segdups(snap),
  tandem: tandem(snap),
  chromosomes: chromosomes(snap),
  gaps: gaps(snap),
  scaffolds: scaffolds(snap),
  t2t: t2t(snap),
  composition: composition(snap),
  cpg: cpg(snap),
  motifs: motifs(snap),
});
