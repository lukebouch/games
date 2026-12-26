import type { Row } from './analyze.ts';

export type Results = { version: number; revision: string; node: string; rows: Row[] };

/** A checkpoint has a manifest followed by one newline-terminated record per trial. */
export function readResults(text: string, checkpoint = false): Results {
  let results: Results;
  if (checkpoint) {
    const lines = text.split('\n');
    // An interrupted append can leave a partial record after the last newline.
    lines.pop();
    const header = lines.shift();
    if (!header) throw Error('Missing checkpoint manifest');
    const { version, revision, node, plan } = JSON.parse(header);
    const rows = lines.map(line => JSON.parse(line)).filter(row => row.status !== 'failed');
    results = { version, revision: revision + ' (checkpoint ' + rows.length + '/' + plan.length + ')', node, rows };
  } else {
    results = JSON.parse(text);
  }
  if (results?.version !== 1 || !Array.isArray(results.rows) || !results.rows.length) {
    throw Error('Expected nonempty version 1 balance results');
  }
  return results;
}
