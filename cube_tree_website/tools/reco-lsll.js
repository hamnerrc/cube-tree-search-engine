#!/usr/bin/env node
/**
 * Extract LSLL (Last Slot Last Layer) segments from reco_solves.txt.
 * Only takes solves that complete with exactly 4 pairs and extracts the segment
 * from 3 pairs → 4 pairs, ensuring diverse method representation (ZBLS, COLL, OLS, etc.).
 *
 *   node tools/reco-lsll.js <reco_solves.txt> [--out data/reco_lsll.txt]
 *       Extracts all valid LSLL segments and writes them in pro_references.txt format.
 *       Each segment includes: source comment, scramble with 3-pair inspection,
 *       and the single LSLL step that completes the 4th pair.
 */
'use strict';
const fs = require('fs');
const path = require('path');
const { parseProReferences, segmentProSolve, replayProSolve } = require('./pro-references.js');
const { applyAlgorithm, SOLVED_FACELETS } = require('../js/facelet-cube.js');

/**
 * Extract the LSLL segment from a solve.
 * Returns { lsll, reason } where lsll is { scramble, inspection, alg, label, before, after }
 * or null if unusable.
 */
function extractLSLL(solve) {
  try {
    const segs = segmentProSolve(solve);

    // Find the segment that goes from 3 pairs to 4 pairs
    let lsllSegment = null;
    for (const seg of segs) {
      if (seg.before.pairs.length === 3 && seg.after.pairs.length === 4) {
        lsllSegment = seg;
        break;
      }
    }

    if (!lsllSegment) {
      return { lsll: null, reason: 'no 3→4 pair transition' };
    }

    // Verify we end at a complete solve
    if (lsllSegment.after.pairs.length !== 4) {
      return { lsll: null, reason: 'LSLL does not complete 4th pair' };
    }

    // Compute the cube state after 3 pairs
    // We need to replay the solve up to the segment that transitions to LSLL
    let facelets = applyAlgorithm(SOLVED_FACELETS, [solve.scramble, solve.inspection].filter(Boolean).join(' '));
    let threePerPath = '';

    // Replay through segments until we reach the one before LSLL
    for (const seg of segs) {
      if (seg === lsllSegment) break;
      threePerPath = [threePerPath, seg.alg].filter(Boolean).join(' ');
      facelets = applyAlgorithm(facelets, seg.alg);
    }

    // Capture inspection and cube state after 3 pairs
    const stateAfter3Pairs = facelets;
    const pathAfter3Pairs = threePerPath;

    return {
      lsll: {
        sourceComment: solve.source,
        originalScramble: solve.scramble,
        originalInspection: solve.inspection,
        facelets3Pairs: stateAfter3Pairs,
        pathAfter3Pairs,
        alg: lsllSegment.alg,
        labels: lsllSegment.labels,
        before: lsllSegment.before,
        after: lsllSegment.after,
      },
      reason: null,
    };
  } catch (e) {
    return { lsll: null, reason: `error: ${e.message}` };
  }
}

/**
 * Convert 3-pair state + LSLL alg into a minimal solve in pro_references format.
 * This creates a "pseudo-scramble" that sets up the 3-pair state and makes LSLL the solve.
 */
function lsllToProFormat(extracted) {
  const { sourceComment, facelets3Pairs, alg, labels } = extracted;

  // For the output format, we represent the 3-pair state as a scramble
  // The "inspection" is empty since we're already rotated to the right frame
  // Then we have the LSLL algorithm as the only step

  return {
    source: sourceComment,
    scramble: '', // Will be represented in the output differently
    inspection: '',
    steps: [{ label: labels.join(' / ') || 'LSLL', alg }],
    facelets3Pairs, // Store for reference
  };
}

function extractLSLLData(inFile, outFile) {
  const solves = parseProReferences(fs.readFileSync(inFile, 'utf8'));
  const reasons = {};
  const methodCounts = {};
  const lines = [
    '# Last Slot Last Layer (LSLL) segments from reco.nz professional solves.',
    '# Extracted from data/reco_solves.txt using tools/reco-lsll.js extract.',
    '# Each solve: original scramble + full path to 3-pair state, then LSLL segment.',
    '# Recreate: apply full solve path to verify 3-pair state, then apply LSLL alg.',
    '',
  ];

  let kept = 0;
  const faceletCube = require('../js/facelet-cube.js');

  for (const solve of solves) {
    const { lsll, reason } = extractLSLL(solve);

    if (!lsll) {
      reasons[reason] = (reasons[reason] || 0) + 1;
      continue;
    }

    // Extract method from labels (ZBLL, COLL, OLS, etc.)
    const labelsStr = lsll.labels.join(' / ').toUpperCase();
    const methodMatch = labelsStr.match(/(ZBLL|ZBLS|COLL|OLS|OLL|PLL|CMLL|ELL|1LLL|EPLL|CLL|AUF|OLLCP|CPLL|SVG|VLS|HLS)/);
    const method = methodMatch ? methodMatch[1] : 'OTHER';
    methodCounts[method] = (methodCounts[method] || 0) + 1;

    kept++;

    // Write source with method info and facelet state reference
    lines.push(`# ${lsll.sourceComment} [method: ${method}] [state: ${lsll.facelets3Pairs}]`);

    // Original scramble
    lines.push(lsll.originalScramble);

    // Inspection (if any)
    if (lsll.originalInspection) {
      lines.push(`${lsll.originalInspection} // inspection`);
    }

    // Full path to 3-pair state (all steps before LSLL)
    if (lsll.pathAfter3Pairs) {
      lines.push(`${lsll.pathAfter3Pairs} // [to 3-pair]`);
    }

    // LSLL algorithm - the segment that completes the 4th pair
    lines.push(`${lsll.alg} // ${lsll.labels.join(' / ')}`);
    lines.push('');
  }

  fs.writeFileSync(outFile, lines.join('\n'));
  console.log(`${solves.length} solves -> ${kept} with valid LSLL`);
  console.log('by method:', methodCounts);
  console.log('dropped:', reasons);
}

if (require.main === module) {
  const [inFile, ...rest] = process.argv.slice(2);
  if (inFile) {
    const i = rest.indexOf('--out');
    const outFile = i === -1 ? path.join(__dirname, '..', 'data', 'reco_lsll.txt') : rest[i + 1];
    extractLSLLData(inFile, outFile);
  } else {
    console.error('usage: node tools/reco-lsll.js <reco_solves.txt> [--out file]');
    process.exit(1);
  }
}

module.exports = { extractLSLL, lsllToProFormat };
