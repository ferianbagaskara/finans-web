import { describe, expect, it, vi } from 'vitest';
import {
  handleShortcutKeyEvent,
  isEditableTarget,
  resolveAddTargetForTab,
  type MinimalTarget,
  type ShortcutKeyEventLike,
  type UseKeyboardShortcutsOptions,
} from './useKeyboardShortcuts';

function makeOptions(
  overrides: Partial<UseKeyboardShortcutsOptions> = {},
): UseKeyboardShortcutsOptions {
  return {
    enabled: true,
    activeTab: 'overview',
    onSelectTab: vi.fn(),
    onOpenBulkUpdate: vi.fn(),
    onOpenAdd: vi.fn(),
    onTogglePrivacyBlur: vi.fn(),
    ...overrides,
  };
}

function makeKeyEvent(
  overrides: Partial<ShortcutKeyEventLike> = {},
): ShortcutKeyEventLike {
  return {
    key: 'n',
    ctrlKey: false,
    metaKey: false,
    altKey: false,
    shiftKey: false,
    target: asTarget({ tagName: 'DIV' }),
    preventDefault: vi.fn(),
    ...overrides,
  };
}

function asTarget(target: MinimalTarget | null): EventTarget | null {
  return target as unknown as EventTarget | null;
}

describe('isEditableTarget', () => {
  it('returns true for input, textarea, and select elements', () => {
    expect(isEditableTarget(asTarget({ tagName: 'INPUT' }))).toBe(true);
    expect(isEditableTarget(asTarget({ tagName: 'input' }))).toBe(true);
    expect(isEditableTarget(asTarget({ tagName: 'TEXTAREA' }))).toBe(true);
    expect(isEditableTarget(asTarget({ tagName: 'SELECT' }))).toBe(true);
  });

  it('returns true for contentEditable elements and descendants', () => {
    expect(
      isEditableTarget(asTarget({ tagName: 'DIV', isContentEditable: true })),
    ).toBe(true);
    expect(
      isEditableTarget(
        asTarget({
          tagName: 'DIV',
          getAttribute: (name) => (name === 'contenteditable' ? 'true' : null),
        }),
      ),
    ).toBe(true);
    expect(
      isEditableTarget(
        asTarget({
          tagName: 'DIV',
          getAttribute: (name) => (name === 'contenteditable' ? '' : null),
        }),
      ),
    ).toBe(true);
    expect(
      isEditableTarget(
        asTarget({
          tagName: 'SPAN',
          closest: () => ({}),
        }),
      ),
    ).toBe(true);
  });

  it('returns false for non-editable elements and null', () => {
    expect(isEditableTarget(null)).toBe(false);
    expect(
      isEditableTarget(
        asTarget({
          tagName: 'DIV',
          isContentEditable: false,
          getAttribute: () => null,
          closest: () => null,
        }),
      ),
    ).toBe(false);
    expect(
      isEditableTarget(
        asTarget({
          tagName: 'BUTTON',
          isContentEditable: false,
          getAttribute: () => 'false',
          closest: () => null,
        }),
      ),
    ).toBe(false);
  });
});

describe('resolveAddTargetForTab', () => {
  it('maps overview and wealth to account and self_debt to self_debt', () => {
    expect(resolveAddTargetForTab('overview')).toBe('account');
    expect(resolveAddTargetForTab('wealth')).toBe('account');
    expect(resolveAddTargetForTab('self_debt')).toBe('self_debt');
  });
});

describe('handleShortcutKeyEvent', () => {
  it('triggers onOpenAdd when pressing n/N on non-editable targets while enabled', () => {
    const opts = makeOptions({ activeTab: 'wealth' });
    const event = makeKeyEvent({ key: 'n' });
    expect(handleShortcutKeyEvent(event, opts)).toBe(true);
    expect(event.preventDefault).toHaveBeenCalledTimes(1);
    expect(opts.onOpenAdd).toHaveBeenCalledTimes(1);

    const upperOpts = makeOptions({ activeTab: 'self_debt' });
    const upperEvent = makeKeyEvent({ key: 'N' });
    expect(handleShortcutKeyEvent(upperEvent, upperOpts)).toBe(true);
    expect(upperOpts.onOpenAdd).toHaveBeenCalledTimes(1);
  });

  it('ignores n when focused in editable elements, disabled, or modifier keys are held', () => {
    const editableTags = ['INPUT', 'TEXTAREA', 'SELECT'];
    for (const tagName of editableTags) {
      const opts = makeOptions();
      const event = makeKeyEvent({ key: 'n', target: asTarget({ tagName }) });
      expect(handleShortcutKeyEvent(event, opts)).toBe(false);
      expect(opts.onOpenAdd).not.toHaveBeenCalled();
    }

    const ceOpts = makeOptions();
    const ceEvent = makeKeyEvent({
      key: 'n',
      target: asTarget({ tagName: 'DIV', isContentEditable: true }),
    });
    expect(handleShortcutKeyEvent(ceEvent, ceOpts)).toBe(false);
    expect(ceOpts.onOpenAdd).not.toHaveBeenCalled();

    const disabledOpts = makeOptions({ enabled: false });
    const disabledEvent = makeKeyEvent({ key: 'n' });
    expect(handleShortcutKeyEvent(disabledEvent, disabledOpts)).toBe(false);
    expect(disabledOpts.onOpenAdd).not.toHaveBeenCalled();

    const modifiers: Array<Partial<ShortcutKeyEventLike>> = [
      { ctrlKey: true },
      { metaKey: true },
      { altKey: true },
      { shiftKey: true },
    ];
    for (const mod of modifiers) {
      const modOpts = makeOptions();
      const modEvent = makeKeyEvent({ key: 'n', ...mod });
      expect(handleShortcutKeyEvent(modEvent, modOpts)).toBe(false);
      expect(modOpts.onOpenAdd).not.toHaveBeenCalled();
    }
  });

  it('triggers onSave on Ctrl+S and Cmd+S outside editable elements', () => {
    const onSave = vi.fn();
    const opts = makeOptions({ onSave });

    const ctrlEvent = makeKeyEvent({ key: 's', ctrlKey: true });
    expect(handleShortcutKeyEvent(ctrlEvent, opts)).toBe(true);
    expect(ctrlEvent.preventDefault).toHaveBeenCalledTimes(1);
    expect(onSave).toHaveBeenCalledTimes(1);

    const cmdEvent = makeKeyEvent({ key: 'S', metaKey: true });
    expect(handleShortcutKeyEvent(cmdEvent, opts)).toBe(true);
    expect(cmdEvent.preventDefault).toHaveBeenCalledTimes(1);
    expect(onSave).toHaveBeenCalledTimes(2);
  });

  it('ignores Ctrl+S and Cmd+S inside editable elements or with Shift/Alt', () => {
    const onSave = vi.fn();
    const opts = makeOptions({ onSave });

    for (const tagName of ['INPUT', 'TEXTAREA', 'SELECT']) {
      const event = makeKeyEvent({
        key: 's',
        ctrlKey: true,
        target: asTarget({ tagName }),
      });
      expect(handleShortcutKeyEvent(event, opts)).toBe(false);
    }

    const ceEvent = makeKeyEvent({
      key: 's',
      metaKey: true,
      target: asTarget({ tagName: 'DIV', isContentEditable: true }),
    });
    expect(handleShortcutKeyEvent(ceEvent, opts)).toBe(false);

    const shiftEvent = makeKeyEvent({ key: 's', ctrlKey: true, shiftKey: true });
    expect(handleShortcutKeyEvent(shiftEvent, opts)).toBe(false);

    const altEvent = makeKeyEvent({ key: 's', metaKey: true, altKey: true });
    expect(handleShortcutKeyEvent(altEvent, opts)).toBe(false);

    expect(onSave).not.toHaveBeenCalled();
  });
});
