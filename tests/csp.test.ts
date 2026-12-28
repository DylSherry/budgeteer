import { describe, expect, it } from 'vitest';
describe('the published page', () => { it('needs no outside servers', async () => { const { CSP } = await import('../vite.config'); expect(CSP).toContain("default-src 'none'"); expect(CSP).not.toMatch(/https?:/); }); });
