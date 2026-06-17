import * as fs from 'fs-extra';
import * as path from 'path';

function hasFrontmatter(text: string): boolean {
    return /^---\s*\n[\s\S]*?\n---/.test(text.trimStart());
}

function frontmatterHasName(text: string): boolean {
    const m = text.trimStart().match(/^---\s*\n([\s\S]*?)\n---/);
    if (!m) return false;
    return /^name:\s*\S+/m.test(m[1]);
}

export function validateCandidate(
    text: string,
    originalText: string,
    maxBytes: number,
): { ok: boolean; reason?: string } {
    if (!text || !text.trim()) {
        return { ok: false, reason: 'empty' };
    }
    if (Buffer.byteLength(text, 'utf-8') > maxBytes) {
        return { ok: false, reason: 'too_large' };
    }
    if (hasFrontmatter(originalText)) {
        if (!hasFrontmatter(text) || !frontmatterHasName(text)) {
            return { ok: false, reason: 'invalid_frontmatter' };
        }
    }
    return { ok: true };
}

export async function writeCandidateSkill(baseTempDir: string, id: string, text: string): Promise<string> {
    const dir = path.join(baseTempDir, id);
    await fs.ensureDir(dir);
    await fs.writeFile(path.join(dir, 'SKILL.md'), text);
    return dir;
}

export async function cleanupDir(dir: string): Promise<void> {
    try { await fs.remove(dir); } catch { /* best-effort */ }
}
