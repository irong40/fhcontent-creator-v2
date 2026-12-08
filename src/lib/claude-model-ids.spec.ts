import { readFileSync } from 'fs';
import { describe, it, expect } from 'vitest';

describe('claude.ts model ids', () => {
    const src = readFileSync('src/lib/claude.ts', 'utf8');
    it('does not name the retired claude-sonnet-4-5-20250929', () => {
        expect(src).not.toContain('claude-sonnet-4-5-20250929');
    });
    it('uses claude-sonnet-4-6 for the default model', () => {
        expect(src.match(/claude-sonnet-4-6/g)?.length).toBe(3);
    });
});
