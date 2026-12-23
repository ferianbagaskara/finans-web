import React, { useEffect, useMemo, useState } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import { Pencil, Plus, X } from 'lucide-react';
import { isValidISODate, todayISODate } from '../engine/dates';
import { LIQUIDITY_TIERS, type Account, type LiquidityTier, type Snapshot } from '../engine/types';
import { formatIDR, formatShortDate, TIER_META } from '../lib/format';
import { formatIdrInput, formatLiveIdrString, parseIdrInput } from '../lib/idrInput';
import { useFinansStore } from '../store/useFinansStore';
import { ConfirmDeleteButton } from './ConfirmDeleteButton';

interface AccountModalProps {
  open: boolean;
  account: Account | null;
  defaultTier?: LiquidityTier;
  onOpenChange: (open: boolean) => void;
}

export const AccountModal: React.FC<AccountModalProps> = ({
  open,
  account,
  defaultTier,
  onOpenChange,
}) => {
  const snapshots = useFinansStore((s) => s.data.snapshots);
  const createAccount = useFinansStore((s) => s.createAccount);
  const updateAccount = useFinansStore((s) => s.updateAccount);
  const deleteAccount = useFinansStore((s) => s.deleteAccount);
  const bulkUpdateBalances = useFinansStore((s) => s.bulkUpdateBalances);
  const updateSnapshot = useFinansStore((s) => s.updateSnapshot);
  const deleteSnapshot = useFinansStore((s) => s.deleteSnapshot);
  const pushToast = useFinansStore((s) => s.pushToast);

  const isEdit = account !== null;

  const [name, setName] = useState('');
  const [tier, setTier] = useState<LiquidityTier>('full_liquid');
  const [category, setCategory] = useState('');
  const [maturityDate, setMaturityDate] = useState('');
  const [initialBalance, setInitialBalance] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  // Add snapshot inline state (edit mode)
  const [showAddSnapshot, setShowAddSnapshot] = useState(false);
  const [newSnapDate, setNewSnapDate] = useState(() => todayISODate());
  const [newSnapBalance, setNewSnapBalance] = useState('');

  // Edit snapshot inline state (edit mode)
  const [editingSnapId, setEditingSnapId] = useState<string | null>(null);
  const [editSnapDate, setEditSnapDate] = useState('');
  const [editSnapBalance, setEditSnapBalance] = useState('');

  useEffect(() => {
    if (!open) return;
    setFormError(null);
    setIsSaving(false);
    setShowAddSnapshot(false);
    setEditingSnapId(null);
    setNewSnapDate(todayISODate());
    setNewSnapBalance('');

    if (account) {
      setName(account.name);
      setTier(account.tier);
      setCategory(account.category ?? '');
      setMaturityDate(account.maturityDate ?? '');
      setInitialBalance('');
    } else {
      setName('');
      setTier(defaultTier ?? 'full_liquid');
      setCategory('');
      setMaturityDate('');
      setInitialBalance('');
    }
  }, [open, account, defaultTier]);

  const accountSnapshots = useMemo<Snapshot[]>(() => {
    if (!account) return [];
    return snapshots
      .filter((s) => s.accountId === account.id)
      .sort((a, b) => b.date.localeCompare(a.date));
  }, [account, snapshots]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedName = name.trim();
    if (!trimmedName) {
      setFormError('Please enter an account name.');
      return;
    }

    if (tier === 'non_liquid' && maturityDate && !isValidISODate(maturityDate)) {
      setFormError('Please enter a valid maturity date.');
      return;
    }

    const parsedInit = initialBalance.trim() ? parseIdrInput(initialBalance) : null;
    if (!isEdit && initialBalance.trim() && parsedInit === null) {
      setFormError('Initial balance must be a valid number.');
      return;
    }

    setFormError(null);
    setIsSaving(true);
    try {
      if (isEdit && account) {
        await updateAccount(account.id, {
          name: trimmedName,
          tier,
          category: category.trim() || null,
          maturityDate: tier === 'non_liquid' && maturityDate ? maturityDate : null,
        });
        pushToast(`Updated ${trimmedName}.`, 'success');
      } else {
        await createAccount({
          name: trimmedName,
          tier,
          ...(category.trim() ? { category: category.trim() } : {}),
          ...(tier === 'non_liquid' && maturityDate ? { maturityDate } : {}),
          ...(parsedInit !== null ? { initialBalance: parsedInit } : {}),
        });
        pushToast(`Added ${trimmedName}.`, 'success');
      }
      onOpenChange(false);
    } catch {
      setFormError('Could not save account changes.');
    } finally {
      setIsSaving(false);
    }
  };

  const handleAddSnapshot = async () => {
    if (!account) return;
    if (!isValidISODate(newSnapDate)) {
      pushToast('Enter a valid snapshot date.', 'error');
      return;
    }
    const parsed = parseIdrInput(newSnapBalance);
    if (parsed === null) {
      pushToast('Enter a valid snapshot balance.', 'error');
      return;
    }
    try {
      await bulkUpdateBalances([{ accountId: account.id, balance: parsed }], newSnapDate);
      pushToast('Saved snapshot.', 'success');
      setShowAddSnapshot(false);
      setNewSnapBalance('');
    } catch {
      pushToast('Could not save snapshot.', 'error');
    }
  };

  const startEditSnapshot = (snap: Snapshot) => {
    setEditingSnapId(snap.id);
    setEditSnapDate(snap.date);
    setEditSnapBalance(formatIdrInput(snap.balance));
  };

  const handleSaveSnapshotEdit = async (snapId: string) => {
    if (!isValidISODate(editSnapDate)) {
      pushToast('Enter a valid snapshot date.', 'error');
      return;
    }
    const parsed = parseIdrInput(editSnapBalance);
    if (parsed === null) {
      pushToast('Enter a valid snapshot balance.', 'error');
      return;
    }
    try {
      await updateSnapshot(snapId, { date: editSnapDate, balance: parsed });
      pushToast('Updated snapshot.', 'success');
      setEditingSnapId(null);
    } catch {
      pushToast('Could not update snapshot.', 'error');
    }
  };

  const handleDeleteSnapshot = async (snapId: string) => {
    try {
      await deleteSnapshot(snapId);
      pushToast('Deleted snapshot.', 'success');
      if (editingSnapId === snapId) setEditingSnapId(null);
    } catch {
      pushToast('Could not delete snapshot.', 'error');
    }
  };

  const handleDeleteAccount = async () => {
    if (!account) return;
    try {
      await deleteAccount(account.id);
      pushToast(`Deleted ${account.name}.`, 'success');
      onOpenChange(false);
    } catch {
      pushToast('Could not delete account.', 'error');
    }
  };

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-[60] bg-black/25" />
        <Dialog.Content className="fixed top-1/2 left-1/2 z-[60] flex max-h-[90vh] w-[calc(100%-2rem)] max-w-[560px] -translate-x-1/2 -translate-y-1/2 flex-col rounded-2xl border border-border-hairline bg-surface outline-none md:rounded-3xl">
          {/* Header */}
          <div className="flex items-start justify-between gap-3 border-b border-border-hairline px-5 py-4">
            <div>
              <Dialog.Title className="text-[16px] font-semibold text-ink-primary">
                {isEdit ? 'Edit account' : 'Add account'}
              </Dialog.Title>
              <Dialog.Description className="mt-0.5 text-[12px] text-ink-muted">
                {isEdit
                  ? 'Update account details or adjust its snapshot history.'
                  : 'Create a wealth account under one of three liquidity tiers.'}
              </Dialog.Description>
            </div>
            <Dialog.Close
              aria-label="Close account modal"
              className="inline-flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-full border border-border-hairline text-ink-muted hover:bg-canvas hover:text-ink-primary"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </Dialog.Close>
          </div>

          {/* Scrollable Content */}
          <div className="flex-1 overflow-y-auto px-5 py-4">
            <form id="account-form" onSubmit={handleSubmit} className="flex flex-col gap-4">
              <div>
                <label
                  htmlFor="account-name"
                  className="mb-1.5 block text-[12px] font-medium text-ink-primary"
                >
                  Account name
                </label>
                <input
                  id="account-name"
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. BCA Checking, Bibit Money Market"
                  className="w-full rounded-xl border border-border-hairline bg-surface px-3.5 py-2 text-[14px] text-ink-primary outline-none focus:border-ink-slate"
                />
              </div>

              <div>
                <span className="mb-1.5 block text-[12px] font-medium text-ink-primary">
                  Liquidity tier
                </span>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                  {LIQUIDITY_TIERS.map((t) => {
                    const meta = TIER_META[t];
                    const selected = tier === t;
                    return (
                      <button
                        key={t}
                        type="button"
                        aria-pressed={selected}
                        onClick={() => setTier(t)}
                        className={`flex cursor-pointer items-center gap-2 rounded-full border px-3 py-2 text-[12px] font-medium transition-colors ${
                          selected
                            ? 'border-ink-slate bg-ink-slate text-white'
                            : 'border-border-hairline bg-surface text-ink-primary hover:bg-canvas'
                        }`}
                      >
                        <span
                          className="h-2.5 w-2.5 shrink-0 rounded-full"
                          style={{ backgroundColor: meta.fill }}
                          aria-hidden="true"
                        />
                        <span className="truncate">{meta.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="account-category"
                    className="mb-1.5 block text-[12px] font-medium text-ink-primary"
                  >
                    Category <span className="font-normal text-ink-muted">(optional)</span>
                  </label>
                  <input
                    id="account-category"
                    type="text"
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    placeholder="e.g. Bank, Deposit, Mutual Fund"
                    className="w-full rounded-xl border border-border-hairline bg-surface px-3.5 py-2 text-[14px] text-ink-primary outline-none focus:border-ink-slate"
                  />
                </div>

                {tier === 'non_liquid' && (
                  <div>
                    <label
                      htmlFor="account-maturity"
                      className="mb-1.5 block text-[12px] font-medium text-ink-primary"
                    >
                      Maturity date{' '}
                      <span className="font-normal text-ink-muted">(optional)</span>
                    </label>
                    <input
                      id="account-maturity"
                      type="date"
                      value={maturityDate}
                      onChange={(e) => setMaturityDate(e.target.value)}
                      className="w-full rounded-xl border border-border-hairline bg-surface px-3.5 py-2 text-[14px] text-ink-primary tabular-nums outline-none focus:border-ink-slate"
                    />
                  </div>
                )}

                {!isEdit && (
                  <div>
                    <label
                      htmlFor="account-initial-balance"
                      className="mb-1.5 block text-[12px] font-medium text-ink-primary"
                    >
                      Initial balance{' '}
                      <span className="font-normal text-ink-muted">(optional)</span>
                    </label>
                    <div className="flex items-center rounded-xl border border-border-hairline bg-surface px-3.5 py-2 focus-within:border-ink-slate">
                      <span className="mr-1.5 text-[12px] font-medium text-ink-muted select-none">
                        Rp
                      </span>
                      <input
                        id="account-initial-balance"
                        type="text"
                        inputMode="numeric"
                        value={initialBalance}
                        onFocus={(e) => e.currentTarget.select()}
                        onChange={(e) => setInitialBalance(formatLiveIdrString(e.target.value))}
                        placeholder="0"
                        className="w-full bg-transparent text-right text-[14px] text-ink-primary tabular-nums outline-none"
                      />
                    </div>
                  </div>
                )}
              </div>

              {formError && (
                <p role="alert" className="text-[12px] font-medium text-delta-down">
                  {formError}
                </p>
              )}
            </form>

            {/* Edit-only: Inline Snapshot History */}
            {isEdit && account && (
              <section className="mt-6 border-t border-border-hairline pt-5">
                <div className="flex items-center justify-between gap-2 pb-3">
                  <h3 className="text-[13px] font-semibold text-ink-primary">
                    Snapshot history{' '}
                    <span className="font-normal text-ink-muted tabular-nums">
                      ({accountSnapshots.length})
                    </span>
                  </h3>
                  <button
                    type="button"
                    onClick={() => setShowAddSnapshot((v) => !v)}
                    className="inline-flex cursor-pointer items-center gap-1 rounded-full border border-border-hairline bg-surface px-2.5 py-1 text-[11px] font-medium text-ink-primary hover:bg-canvas"
                  >
                    <Plus className="h-3 w-3" aria-hidden="true" />
                    Add snapshot
                  </button>
                </div>

                {showAddSnapshot && (
                  <div className="mb-3 flex flex-wrap items-center gap-2 rounded-xl border border-border-hairline bg-canvas/50 p-2.5">
                    <input
                      type="date"
                      aria-label="New snapshot date"
                      value={newSnapDate}
                      onChange={(e) => setNewSnapDate(e.target.value)}
                      className="rounded-lg border border-border-hairline bg-surface px-2.5 py-1.5 text-[12px] text-ink-primary tabular-nums outline-none focus:border-ink-slate"
                    />
                    <div className="flex flex-1 min-w-[130px] items-center rounded-lg border border-border-hairline bg-surface px-2.5 py-1.5 focus-within:border-ink-slate">
                      <span className="mr-1 text-[11px] text-ink-muted">Rp</span>
                      <input
                        type="text"
                        inputMode="numeric"
                        aria-label="New snapshot balance"
                        value={newSnapBalance}
                        onFocus={(e) => e.currentTarget.select()}
                        onChange={(e) => setNewSnapBalance(formatLiveIdrString(e.target.value))}
                        placeholder="0"
                        className="w-full bg-transparent text-right text-[12px] font-medium text-ink-primary tabular-nums outline-none"
                      />
                    </div>
                    <button
                      type="button"
                      onClick={() => void handleAddSnapshot()}
                      className="cursor-pointer rounded-full bg-ink-slate px-3 py-1.5 text-[11px] font-semibold text-white hover:bg-ink-primary"
                    >
                      Save
                    </button>
                  </div>
                )}

                {accountSnapshots.length === 0 ? (
                  <p className="rounded-xl border border-dashed border-border-hairline p-4 text-center text-[12px] text-ink-muted">
                    No snapshots recorded yet.
                  </p>
                ) : (
                  <ul className="max-h-[210px] divide-y divide-border-hairline overflow-y-auto rounded-xl border border-border-hairline">
                    {accountSnapshots.map((snap) => {
                      const isEditingSnap = editingSnapId === snap.id;
                      if (isEditingSnap) {
                        return (
                          <li
                            key={snap.id}
                            className="flex flex-wrap items-center gap-2 bg-canvas/40 px-3 py-2"
                          >
                            <input
                              type="date"
                              aria-label="Edit snapshot date"
                              value={editSnapDate}
                              onChange={(e) => setEditSnapDate(e.target.value)}
                              className="rounded-lg border border-border-hairline bg-surface px-2 py-1 text-[12px] text-ink-primary tabular-nums outline-none focus:border-ink-slate"
                            />
                            <div className="flex flex-1 min-w-[120px] items-center rounded-lg border border-border-hairline bg-surface px-2 py-1 focus-within:border-ink-slate">
                              <span className="mr-1 text-[11px] text-ink-muted">Rp</span>
                              <input
                                type="text"
                                inputMode="numeric"
                                aria-label="Edit snapshot balance"
                                value={editSnapBalance}
                                onFocus={(e) => e.currentTarget.select()}
                                onChange={(e) =>
                                  setEditSnapBalance(formatLiveIdrString(e.target.value))
                                }
                                className="w-full bg-transparent text-right text-[12px] font-medium text-ink-primary tabular-nums outline-none"
                              />
                            </div>
                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => void handleSaveSnapshotEdit(snap.id)}
                                className="cursor-pointer rounded-full bg-ink-slate px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-ink-primary"
                              >
                                Save
                              </button>
                              <button
                                type="button"
                                onClick={() => setEditingSnapId(null)}
                                className="cursor-pointer rounded-full border border-border-hairline bg-surface px-2 py-1 text-[11px] text-ink-muted hover:text-ink-primary"
                              >
                                Cancel
                              </button>
                            </div>
                          </li>
                        );
                      }

                      return (
                        <li
                          key={snap.id}
                          className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 text-[12px]"
                        >
                          <div className="flex items-center gap-3">
                            <span className="text-ink-muted tabular-nums">
                              {formatShortDate(snap.date)}
                            </span>
                            <span className="font-semibold text-ink-primary tabular-nums">
                              {formatIDR(snap.balance)}
                            </span>
                          </div>
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => startEditSnapshot(snap)}
                              aria-label={`Edit snapshot from ${formatShortDate(snap.date)}`}
                              className="inline-flex cursor-pointer items-center gap-1 rounded-full border border-border-hairline bg-surface px-2 py-1 text-[11px] font-medium text-ink-primary hover:bg-canvas"
                            >
                              <Pencil className="h-3 w-3" aria-hidden="true" />
                              Edit
                            </button>
                            <ConfirmDeleteButton
                              compact
                              label={`Delete snapshot from ${formatShortDate(snap.date)}`}
                              confirmLabel="Confirm"
                              onConfirm={() => handleDeleteSnapshot(snap.id)}
                            />
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                )}

                {/* Danger Zone */}
                <div className="mt-5 border-t border-border-hairline pt-4">
                  <ConfirmDeleteButton
                    label="Delete account"
                    confirmLabel="Confirm delete"
                    warning={`Deleting this account will permanently remove all ${accountSnapshots.length} ${accountSnapshots.length === 1 ? 'snapshot' : 'snapshots'} in its history.`}
                    onConfirm={handleDeleteAccount}
                  />
                </div>
              </section>
            )}
          </div>

          {/* Footer */}
          <div className="flex items-center justify-end gap-2 border-t border-border-hairline px-5 py-4">
            <Dialog.Close className="cursor-pointer rounded-full border border-border-hairline bg-surface px-4 py-2 text-[13px] font-medium text-ink-primary hover:bg-canvas">
              Cancel
            </Dialog.Close>
            <button
              type="submit"
              form="account-form"
              disabled={isSaving}
              className="cursor-pointer rounded-full bg-cta-marigold px-5 py-2 text-[13px] font-semibold text-ink-primary transition-colors hover:bg-[#eab024] disabled:opacity-50"
            >
              {isSaving ? 'Saving…' : isEdit ? 'Save changes' : 'Add account'}
            </button>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
};
