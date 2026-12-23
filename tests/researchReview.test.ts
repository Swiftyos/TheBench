import { describe, expect, it } from 'vitest';
import { screenSources, reviewRequested } from '../src/agent/researchReview';

const hit = (title: string, host: string, snippet = '') => ({ title, snippet, url: 'https://' + host + '/doc.pdf' });
describe('engineering research triage', () => {
  it('rejects a different part and unrelated property and ranks a matching brand document first', () => {
    const primary = hit('Acme X2 connector height', 'docs.acme.com');
    const secondary = hit('Acme X2 connector height', 'archive.org');
    expect(screenSources('Acme X2 connector height datasheet', [
      hit('Acme X3 connector height', 'other.org'), hit('Acme X2 connector voltage', 'wrong.org'),
      secondary, primary, primary,
    ], 'connector height')).toEqual([primary, secondary]);
  });
  it.each(['lightfastness', 'water vapour permeability', 'polling interval', 'surface roughness'])('matches a field from the brief: %s', field => {
    const relevant = hit('Example K7 ' + field, 'example.org');
    expect(screenSources('Example K7 ' + field + ' specifications', [hit('Example K7 unrelated', 'other.org'), relevant], field)).toEqual([relevant]);
  });
  it('leaves explicit maker values on the normal edit path', () => {
    expect(reviewRequested('Update the TBDs')).toBe(true);
    expect(reviewRequested('Set the TBD clearance to 1.5 mm')).toBe(false);
  });
});
