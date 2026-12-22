import { describe, expect, it } from 'vitest';
import { isEditableTarget, type MinimalTarget } from './useKeyboardShortcuts';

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
