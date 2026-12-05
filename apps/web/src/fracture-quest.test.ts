import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

describe('FRACTURE: EcoQuest & StormSentinel Web Route & Brand Hygiene', () => {
  it('mounts /fracture in App.tsx and enforces Zero-Harm STAY_CLEAR in UI', () => {
    const appTsx = readFileSync(resolve(__dirname, './App.tsx'), 'utf8');
    expect(appTsx).toContain('/fracture');
    expect(appTsx).toContain('FractureQuestPage');

    const fqTsx = readFileSync(resolve(__dirname, './pages/FractureQuestPage.tsx'), 'utf8');
    expect(fqTsx).toContain('STAY_CLEAR HARD LOCK');
    expect(fqTsx).toContain('pii_scrubbed: true');
  });
});
