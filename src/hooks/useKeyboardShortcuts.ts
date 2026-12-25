import { useEffect, useRef } from 'react';
import type { FinerraTab } from '../store/useFinerraStore';

export interface MinimalTarget {
  tagName?: string;
  isContentEditable?: boolean;
  getAttribute?: (name: string) => string | null;
  closest?: (selector: string) => unknown;
}

/**
 * Returns true when a keyboard event originates from an editable control
 * so single-key shortcuts never hijack typing.
 */
export function isEditableTarget(target: EventTarget | null): boolean {
  if (!target || typeof target !== 'object') {
    return false;
  }

  const el = target as MinimalTarget;
  const tag = typeof el.tagName === 'string' ? el.tagName.toUpperCase() : '';
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') {
    return true;
  }

  if (el.isContentEditable === true) {
    return true;
  }

  if (typeof el.getAttribute === 'function') {
    const ce = el.getAttribute('contenteditable');
    if (ce === '' || ce === 'true') {
      return true;
    }
  }

  if (typeof el.closest === 'function') {
    const match = el.closest('[contenteditable="true"], [contenteditable=""]');
    if (match) {
      return true;
    }
  }

  return false;
}

export interface UseKeyboardShortcutsOptions {
  enabled: boolean;
  activeTab: FinerraTab;
  onSelectTab: (tab: FinerraTab) => void;
  onOpenBulkUpdate: () => void;
  onOpenAdd: () => void;
  onTogglePrivacyBlur: () => void;
  onSave?: () => void;
}

const TAB_KEYS: Record<string, FinerraTab> = {
  '1': 'overview',
  '2': 'wealth',
  '3': 'self_debt',
  '4': 'insights',
};

export function resolveAddTargetForTab(tab: FinerraTab): 'account' | 'self_debt' {
  return tab === 'self_debt' ? 'self_debt' : 'account';
}

export interface ShortcutKeyEventLike {
  key: string;
  ctrlKey: boolean;
  metaKey: boolean;
  altKey: boolean;
  shiftKey: boolean;
  target: EventTarget | null;
  preventDefault: () => void;
}

export function handleShortcutKeyEvent(
  event: ShortcutKeyEventLike,
  opts: UseKeyboardShortcutsOptions,
): boolean {
  if (isEditableTarget(event.target)) {
    return false;
  }

  const key = event.key.toLowerCase();

  // Ctrl+S / Cmd+S quick-save when not inside an editable input
  if (
    (event.ctrlKey || event.metaKey) &&
    !event.altKey &&
    !event.shiftKey &&
    key === 's'
  ) {
    if (opts.onSave) {
      event.preventDefault();
      opts.onSave();
      return true;
    }
    return false;
  }

  if (event.ctrlKey || event.metaKey || event.altKey) {
    return false;
  }

  // Always allow Shift+H to toggle privacy blur
  if (event.shiftKey && key === 'h') {
    event.preventDefault();
    opts.onTogglePrivacyBlur();
    return true;
  }

  if (!opts.enabled || event.shiftKey) {
    return false;
  }

  const tab = TAB_KEYS[event.key];
  if (tab) {
    event.preventDefault();
    opts.onSelectTab(tab);
    return true;
  }

  if (key === 'u') {
    event.preventDefault();
    opts.onOpenBulkUpdate();
    return true;
  }

  if (key === 'n') {
    event.preventDefault();
    opts.onOpenAdd();
    return true;
  }

  return false;
}

export function useKeyboardShortcuts(options: UseKeyboardShortcutsOptions): void {
  const optionsRef = useRef(options);
  optionsRef.current = options;

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      handleShortcutKeyEvent(event, optionsRef.current);
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, []);
}
