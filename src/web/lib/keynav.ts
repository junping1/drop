// Pure helpers for switching the previewed file with the up/down arrow keys in
// a directory share. Kept out of DirBrowser.svelte so they can be unit-tested
// without a DOM/browser test harness.

import type { DirEntry } from './types';

/** Sidebar search rule: a file matches by name, a folder if any descendant matches. */
export function matchesSearch(node: DirEntry, query: string): boolean {
  if (!query) return true;
  if (!node.is_dir) {
    return node.name.toLowerCase().includes(query);
  }
  return node.children.some((c) => matchesSearch(c, query));
}

/** All files under `tree` in sidebar order, filtered by the search query. */
export function listFiles(tree: DirEntry, query: string): string[] {
  const out: string[] = [];
  const walk = (node: DirEntry) => {
    for (const child of node.children || []) {
      if (!matchesSearch(child, query)) continue;
      if (child.is_dir) walk(child);
      else out.push(child.rel_path);
    }
  };
  walk(tree);
  return out;
}

/**
 * The file one step before/after `current`. With no current file (or one hidden
 * by the search), down starts at the first file and up at the last. Returns
 * null at either end instead of wrapping.
 */
export function adjacentFile(files: string[], current: string, step: 1 | -1): string | null {
  if (!files.length) return null;
  const index = files.indexOf(current);
  if (index === -1) return step === 1 ? files[0] : files[files.length - 1];
  return files[index + step] ?? null;
}

/** 1 for a bare ArrowDown, -1 for a bare ArrowUp, otherwise null. */
export function arrowStep(e: KeyboardEvent): 1 | -1 | null {
  if (e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return null;
  if (e.key === 'ArrowDown') return 1;
  if (e.key === 'ArrowUp') return -1;
  return null;
}

/** True when the key event comes from somewhere the user is typing. */
export function isTypingTarget(target: EventTarget | null): boolean {
  if (!target) return false;
  const el = target as { tagName?: string; isContentEditable?: boolean };
  const tag = (el.tagName || '').toUpperCase();
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || el.isContentEditable === true;
}
