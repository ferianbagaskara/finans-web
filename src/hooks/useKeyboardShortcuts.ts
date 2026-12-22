import { useEffect, useRef } from 'react';
import type { FinansTab } from '../store/useFinansStore';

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
  activeTab: FinansTab;
  onSelectTab: (tab: FinansTab) => void;
  onOpenBulkUpdate: () => void;
  onOpenAdd: () => void;
  onTogglePrivacyBlur: () => void;
}

const TAB_KEYS: Record<string, FinansTab> = {
  '1': 'overview',
  '2': 'wealth',
  '3': 'self_debt',
  '4': 'insights',
};

export function useKeyboardShortcuts(options: UseKeyboardShortcutsOptions): void {
  const optionsRef = useRef(options);
  optionsRef.current = options;

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.ctrlKey || event.metaKey || event.altKey) {
        return;
      }
      if (isEditableTarget(event.target)) {
        return;
      }

      const opts = optionsRef.current;
      const key = event.key.toLowerCase();

      // Always allow Shift+H to toggle privacy blur
      if (event.shiftKey && key === 'h') {
        event.preventDefault();
        opts.onTogglePrivacyBlur();
        return;
      }

      if (!opts.enabled || event.shiftKey) {
        return;
      }

      const tab = TAB_KEYS[event.key];
      if (tab) {
        event.preventDefault();
        opts.onSelectTab(tab);
        return;
      }

      if (key === 'u') {
        event.preventDefault();
        opts.onOpenBulkUpdate();
        return;
      }

      if (key === 'n') {
        event.preventDefault();
        opts.onOpenAdd();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, []);
}
