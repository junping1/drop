import { readFileSync } from 'fs';
import { join } from 'path';
import { describe, expect, test } from 'bun:test';
import type { DirEntry } from '../src/web/lib/types';
import { adjacentFile, arrowStep, isTypingTarget, listFiles, matchesSearch } from '../src/web/lib/keynav';

function file(rel_path: string): DirEntry {
  const name = rel_path.split('/').pop() || rel_path;
  return { name, rel_path, is_dir: false, size: 1, mtime: 0, children: [] };
}

function dir(rel_path: string, children: DirEntry[]): DirEntry {
  const name = rel_path.split('/').pop() || rel_path;
  return { name, rel_path, is_dir: true, size: 0, mtime: 0, children };
}

const tree = dir('', [
  dir('docs', [file('docs/a.md'), dir('docs/deep', [file('docs/deep/b.md')])]),
  dir('empty', []),
  file('README.md'),
  file('notes.txt'),
]);

describe('directory share keyboard navigation', () => {
  test('listFiles walks files in tree order, including collapsed folders', () => {
    expect(listFiles(tree, '')).toEqual(['docs/a.md', 'docs/deep/b.md', 'README.md', 'notes.txt']);
  });

  test('listFiles applies the same filter as the sidebar search', () => {
    expect(listFiles(tree, 'md')).toEqual(['docs/a.md', 'docs/deep/b.md', 'README.md']);
    expect(matchesSearch(file('README.md'), 'readme')).toBe(true);
    expect(matchesSearch(dir('empty', []), 'x')).toBe(false);
  });

  test('adjacentFile steps forward and back without wrapping', () => {
    const files = ['a', 'b', 'c'];
    expect(adjacentFile(files, 'b', 1)).toBe('c');
    expect(adjacentFile(files, 'b', -1)).toBe('a');
    expect(adjacentFile(files, 'c', 1)).toBeNull();
    expect(adjacentFile(files, 'a', -1)).toBeNull();
  });

  test('adjacentFile starts from the first or last file when nothing is open', () => {
    expect(adjacentFile(['a', 'b'], '', 1)).toBe('a');
    expect(adjacentFile(['a', 'b'], '', -1)).toBe('b');
    expect(adjacentFile(['a', 'b'], 'filtered-out', 1)).toBe('a');
    expect(adjacentFile([], '', 1)).toBeNull();
  });

  test('arrowStep maps only bare up/down keys', () => {
    const key = (k: string, mods: Partial<KeyboardEvent> = {}) =>
      ({ key: k, altKey: false, ctrlKey: false, metaKey: false, shiftKey: false, ...mods }) as KeyboardEvent;
    expect(arrowStep(key('ArrowDown'))).toBe(1);
    expect(arrowStep(key('ArrowUp'))).toBe(-1);
    expect(arrowStep(key('ArrowLeft'))).toBeNull();
    expect(arrowStep(key('ArrowDown', { shiftKey: true }))).toBeNull();
    expect(arrowStep(key('ArrowUp', { metaKey: true }))).toBeNull();
  });

  test('isTypingTarget leaves text fields alone', () => {
    expect(isTypingTarget({ tagName: 'INPUT', isContentEditable: false } as unknown as EventTarget)).toBe(true);
    expect(isTypingTarget({ tagName: 'TEXTAREA', isContentEditable: false } as unknown as EventTarget)).toBe(true);
    expect(isTypingTarget({ tagName: 'DIV', isContentEditable: true } as unknown as EventTarget)).toBe(true);
    expect(isTypingTarget({ tagName: 'DIV', isContentEditable: false } as unknown as EventTarget)).toBe(false);
    expect(isTypingTarget(null)).toBe(false);
  });

  test('DirBrowser wires page-level arrow keys and opens files focused in the sidebar', () => {
    const source = readFileSync(join(import.meta.dir, '..', 'src/web/components/DirBrowser.svelte'), 'utf-8');
    expect(source).toContain("window.addEventListener('keydown'");
    expect(source).toContain('adjacentFile(');
    expect(source).toContain('listFiles(tree, searchQuery)');
    expect(source).toContain('e.defaultPrevented');
    expect(source).toContain('openFocusedFile(');
  });

  test('FileTreeItem shares the search rule with keyboard navigation', () => {
    const source = readFileSync(join(import.meta.dir, '..', 'src/web/components/FileTreeItem.svelte'), 'utf-8');
    expect(source).toContain("from '../lib/keynav'");
    expect(source).not.toContain('function matchesSearch');
  });

  test('code preview iframe forwards up/down to the page so a clicked preview still switches files', () => {
    const source = readFileSync(join(import.meta.dir, '..', 'src/web/components/CodePreview.svelte'), 'utf-8');
    expect(source).toContain("iframeDoc.addEventListener('keydown'");
    expect(source).toContain('cancelable: true');
    expect(source).toContain('iframeEl.dispatchEvent(forwarded)');
  });
});
