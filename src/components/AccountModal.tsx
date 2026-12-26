import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import { Pencil, Plus, X } from 'lucide-react';
import { DEFAULT_CURRENCY, getCurrencySymbol } from '../engine/currency';
import { isValidISODate, todayISODate } from '../engine/dates';
import { LIQUIDITY_TIERS, type Account, type LiquidityTier, type Snapshot } from '../engine/types';
import { formatCurrency, formatShortDate, getTierMeta } from '../lib/format';
import {
  formatAmountInput,
  formatLiveAmountString,
  parseAmountInput,
} from '../lib/idrInput';
import { useFinerraStore } from '../store/useFinerraStore';
import { useI18n } from '../store/useLanguageStore';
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
  const { lang, t } = useI18n();
  const snapshots = useFinerraStore((s) => s.data.snapshots);
  const currency = useFinerraStore((s) => s.data.meta.currency ?? DEFAULT_CURRENCY);
  const currencySymbol = getCurrencySymbol(currency);
  const createAccount = useFinerraStore((s) => s.createAccount);
  const updateAccount = useFinerraStore((s) => s.updateAccount);
  const deleteAccount = useFinerraStore((s) => s.deleteAccount);
  const bulkUpdateBalances = useFinerraStore((s) => s.bulkUpdateBalances);
  const updateSnapshot = useFinerraStore((s) => s.updateSnapshot);
  const deleteSnapshot = useFinerraStore((s) => s.deleteSnapshot);
  const pushToast = useFinerraStore((s) => s.pushToast);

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

  const prevLangRef = useRef(lang);

  useEffect(() => {
    if (!open) return;
    setFormError(null);
    setIsSaving(false);
    setShowAddSnapshot(false);
    setEditingSnapId(null);
    setNewSnapDate(todayISODate());
    setNewSnapBalance('');
    prevLangRef.current = lang;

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

  useEffect(() => {
    if (prevLangRef.current === lang) return;
    const oldLang = prevLangRef.current;
    prevLangRef.current = lang;
    const reformat = (raw: string) => {
      const parsed = parseAmountInput(raw, oldLang);
      return parsed === null ? '' : formatAmountInput(parsed, lang);
    };
    setInitialBalance((v) => reformat(v));
    setNewSnapBalance((v) => reformat(v));
    setEditSnapBalance((v) => reformat(v));
  }, [lang]);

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
      setFormError(t.accountModal.errNameRequired);
      return;
    }

    if (tier === 'non_liquid' && maturityDate && !isValidISODate(maturityDate)) {
      setFormError(t.accountModal.errMaturityInvalid);
      return;
    }

    const parsedInit = initialBalance.trim() ? parseAmountInput(initialBalance, lang) : null;
    if (!isEdit && initialBalance.trim() && parsedInit === null) {
      setFormError(t.accountModal.errInitialBalanceInvalid);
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
        pushToast(t.accountModal.updatedToast(trimmedName), 'success');
      } else {
        await createAccount({
          name: trimmedName,
          tier,
          ...(category.trim() ? { category: category.trim() } : {}),
          ...(tier === 'non_liquid' && maturityDate ? { maturityDate } : {}),
          ...(parsedInit !== null ? { initialBalance: parsedInit } : {}),
        });
        pushToast(t.accountModal.addedToast(trimmedName), 'success');
      }
      onOpenChange(false);
    } catch {
      setFormError(t.accountModal.errSaveFailed);
    } finally {
      setIsSaving(false);
    }
  };

  const handleAddSnapshot = async () => {
    if (!account) return;
    if (!isValidISODate(newSnapDate)) {
      pushToast(t.accountModal.invalidSnapDateToast, 'error');
      return;
    }
    const parsed = parseAmountInput(newSnapBalance, lang);
    if (parsed === null) {
      pushToast(t.accountModal.invalidSnapBalanceToast, 'error');
      return;
    }
    try {
      await bulkUpdateBalances([{ accountId: account.id, balance: parsed }], newSnapDate);
      pushToast(t.accountModal.savedSnapToast, 'success');
      setShowAddSnapshot(false);
      setNewSnapBalance('');
    } catch {
      pushToast(t.accountModal.saveSnapFailedToast, 'error');
    }
  };

  const startEditSnapshot = (snap: Snapshot) => {
    setEditingSnapId(snap.id);
    setEditSnapDate(snap.date);
    setEditSnapBalance(formatAmountInput(snap.balance, lang));
  };

  const handleSaveSnapshotEdit = async (snapId: string) => {
    if (!isValidISODate(editSnapDate)) {
      pushToast(t.accountModal.invalidSnapDateToast, 'error');
      return;
    }
    const parsed = parseAmountInput(editSnapBalance, lang);
    if (parsed === null) {
      pushToast(t.accountModal.invalidSnapBalanceToast, 'error');
      return;
    }
    try {
      await updateSnapshot(snapId, { date: editSnapDate, balance: parsed });
      pushToast(t.accountModal.updatedSnapToast, 'success');
      setEditingSnapId(null);
    } catch {
      pushToast(t.accountModal.updateSnapFailedToast, 'error');
    }
  };

  const handleDeleteSnapshot = async (snapId: string) => {
    try {
      await deleteSnapshot(snapId);
      pushToast(t.accountModal.deletedSnapToast, 'success');
      if (editingSnapId === snapId) setEditingSnapId(null);
    } catch {
      pushToast(t.accountModal.deleteSnapFailedToast, 'error');
    }
  };

  const handleDeleteAccount = async () => {
    if (!account) return;
    try {
      await deleteAccount(account.id);
      pushToast(t.accountModal.deletedToast(account.name), 'success');
      onOpenChange(false);
    } catch {
      pushToast(t.accountModal.deleteFailedToast, 'error');
    }
  };

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-[60] bg-black/25 dark:bg-black/50" />
        <Dialog.Content className="fixed top-1/2 left-1/2 z-[60] flex max-h-[90vh] w-[calc(100%-2rem)] max-w-[560px] -translate-x-1/2 -translate-y-1/2 flex-col rounded-2xl border border-border-hairline bg-surface outline-none md:rounded-3xl">
          {/* Header */}
          <div className="flex items-start justify-between gap-3 border-b border-border-hairline px-5 py-4">
            <div>
              <Dialog.Title className="text-[16px] font-semibold text-ink-primary">
                {isEdit ? t.accountModal.editTitle : t.accountModal.addTitle}
              </Dialog.Title>
              <Dialog.Description className="mt-0.5 text-[12px] text-ink-muted">
                {isEdit ? t.accountModal.editDesc : t.accountModal.addDesc}
              </Dialog.Description>
            </div>
            <Dialog.Close
              aria-label={t.accountModal.closeAria}
              className="inline-flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-full border border-border-hairline text-ink-muted hover:bg-subtle hover:text-ink-primary"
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
                  {t.accountModal.nameLabel}
                </label>
                <input
                  id="account-name"
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder={t.accountModal.namePlaceholder}
                  className="min-h-[44px] w-full rounded-xl border border-border-hairline bg-elevated px-3.5 py-2 text-[14px] text-ink-primary outline-none focus:border-ink-slate lg:min-h-[40px]"
                />
              </div>

              <div>
                <span className="mb-1.5 block text-[12px] font-medium text-ink-primary">
                  {t.accountModal.tierLabel}
                </span>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                  {LIQUIDITY_TIERS.map((tierKey) => {
                    const meta = getTierMeta(tierKey, lang);
                    const selected = tier === tierKey;
                    return (
                      <button
                        key={tierKey}
                        type="button"
                        aria-pressed={selected}
                        onClick={() => setTier(tierKey)}
                        className={`flex cursor-pointer items-center gap-2 rounded-full border px-3 py-2 text-[12px] font-medium transition-colors ${
                          selected
                            ? 'border-pill-active bg-pill-active text-pill-active-ink'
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
                    {t.accountModal.categoryLabel}{' '}
                    <span className="font-normal text-ink-muted">{t.common.optional}</span>
                  </label>
                  <input
                    id="account-category"
                    type="text"
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    placeholder={t.accountModal.categoryPlaceholder}
                    className="min-h-[44px] w-full rounded-xl border border-border-hairline bg-elevated px-3.5 py-2 text-[14px] text-ink-primary outline-none focus:border-ink-slate lg:min-h-[40px]"
                  />
                </div>

                {tier === 'non_liquid' && (
                  <div>
                    <label
                      htmlFor="account-maturity"
                      className="mb-1.5 block text-[12px] font-medium text-ink-primary"
                    >
                      {t.accountModal.maturityLabel}{' '}
                      <span className="font-normal text-ink-muted">{t.common.optional}</span>
                    </label>
                    <input
                      id="account-maturity"
                      type="date"
                      value={maturityDate}
                      onChange={(e) => setMaturityDate(e.target.value)}
                      className="min-h-[44px] w-full rounded-xl border border-border-hairline bg-elevated px-3.5 py-2 text-[14px] text-ink-primary tabular-nums outline-none focus:border-ink-slate lg:min-h-[40px]"
                    />
                  </div>
                )}

                {!isEdit && (
                  <div>
                    <label
                      htmlFor="account-initial-balance"
                      className="mb-1.5 block text-[12px] font-medium text-ink-primary"
                    >
                      {t.accountModal.initialBalanceLabel}{' '}
                      <span className="font-normal text-ink-muted">{t.common.optional}</span>
                    </label>
                    <div className="flex min-h-[44px] items-center rounded-xl border border-border-hairline bg-elevated px-3.5 py-2 focus-within:border-ink-slate lg:min-h-[40px]">
                      <span className="mr-1.5 whitespace-nowrap text-[12px] font-medium text-ink-muted select-none">
                        {currencySymbol}
                      </span>
                      <input
                        id="account-initial-balance"
                        type="text"
                        inputMode="decimal"
                        value={initialBalance}
                        onFocus={(e) => e.currentTarget.select()}
                        onChange={(e) =>
                          setInitialBalance(formatLiveAmountString(e.target.value, lang))
                        }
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
                    {t.accountModal.snapshotHistory}{' '}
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
                    {t.accountModal.addSnapshot}
                  </button>
                </div>

                {showAddSnapshot && (
                  <div className="mb-3 flex flex-wrap items-center gap-2 rounded-xl border border-border-hairline bg-canvas/50 p-2.5">
                    <input
                      type="date"
                      aria-label={t.accountModal.newSnapDateAria}
                      value={newSnapDate}
                      onChange={(e) => setNewSnapDate(e.target.value)}
                      className="rounded-lg border border-border-hairline bg-elevated px-2.5 py-1.5 text-[12px] text-ink-primary tabular-nums outline-none focus:border-ink-slate"
                    />
                    <div className="flex flex-1 min-w-[140px] items-center rounded-lg border border-border-hairline bg-elevated px-2.5 py-1.5 focus-within:border-ink-slate">
                      <span className="mr-1 whitespace-nowrap text-[11px] text-ink-muted">
                        {currencySymbol}
                      </span>
                      <input
                        type="text"
                        inputMode="decimal"
                        aria-label={t.accountModal.newSnapBalanceAria}
                        value={newSnapBalance}
                        onFocus={(e) => e.currentTarget.select()}
                        onChange={(e) =>
                          setNewSnapBalance(formatLiveAmountString(e.target.value, lang))
                        }
                        placeholder="0"
                        className="w-full bg-transparent text-right text-[12px] font-medium text-ink-primary tabular-nums outline-none"
                      />
                    </div>
                    <button
                      type="button"
                      onClick={() => void handleAddSnapshot()}
                      className="cursor-pointer rounded-full bg-pill-active px-3 py-1.5 text-[11px] font-semibold text-pill-active-ink hover:opacity-90"
                    >
                      {t.common.save}
                    </button>
                  </div>
                )}

                {accountSnapshots.length === 0 ? (
                  <p className="rounded-xl border border-dashed border-border-hairline p-4 text-center text-[12px] text-ink-muted">
                    {t.accountModal.noSnapshotsYet}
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
                              aria-label={t.accountModal.editSnapDateAria}
                              value={editSnapDate}
                              onChange={(e) => setEditSnapDate(e.target.value)}
                              className="rounded-lg border border-border-hairline bg-elevated px-2 py-1 text-[12px] text-ink-primary tabular-nums outline-none focus:border-ink-slate"
                            />
                            <div className="flex flex-1 min-w-[130px] items-center rounded-lg border border-border-hairline bg-elevated px-2 py-1 focus-within:border-ink-slate">
                              <span className="mr-1 whitespace-nowrap text-[11px] text-ink-muted">
                                {currencySymbol}
                              </span>
                              <input
                                type="text"
                                inputMode="decimal"
                                aria-label={t.accountModal.editSnapBalanceAria}
                                value={editSnapBalance}
                                onFocus={(e) => e.currentTarget.select()}
                                onChange={(e) =>
                                  setEditSnapBalance(
                                    formatLiveAmountString(e.target.value, lang),
                                  )
                                }
                                className="w-full bg-transparent text-right text-[12px] font-medium text-ink-primary tabular-nums outline-none"
                              />
                            </div>
                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => void handleSaveSnapshotEdit(snap.id)}
                                className="cursor-pointer rounded-full bg-pill-active px-2.5 py-1 text-[11px] font-semibold text-pill-active-ink hover:opacity-90"
                              >
                                {t.common.save}
                              </button>
                              <button
                                type="button"
                                onClick={() => setEditingSnapId(null)}
                                className="cursor-pointer rounded-full border border-border-hairline bg-surface px-2 py-1 text-[11px] text-ink-muted hover:text-ink-primary"
                              >
                                {t.common.cancel}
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
                              {formatShortDate(snap.date, lang)}
                            </span>
                            <span className="font-semibold whitespace-nowrap text-ink-primary tabular-nums">
                              {formatCurrency(snap.balance, currency, lang)}
                            </span>
                          </div>
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => startEditSnapshot(snap)}
                              aria-label={t.accountModal.editSnapshotAria(
                                formatShortDate(snap.date, lang),
                              )}
                              className="inline-flex cursor-pointer items-center gap-1 rounded-full border border-border-hairline bg-surface px-2 py-1 text-[11px] font-medium text-ink-primary hover:bg-canvas"
                            >
                              <Pencil className="h-3 w-3" aria-hidden="true" />
                              {t.common.edit}
                            </button>
                            <ConfirmDeleteButton
                              compact
                              label={t.accountModal.deleteSnapshotAria(
                                formatShortDate(snap.date, lang),
                              )}
                              confirmLabel={t.common.confirm}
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
                    label={t.accountModal.deleteAccount}
                    confirmLabel={t.common.confirmDelete}
                    warning={t.accountModal.deleteWarning(accountSnapshots.length)}
                    onConfirm={handleDeleteAccount}
                  />
                </div>
              </section>
            )}
          </div>

          {/* Footer */}
          <div className="flex items-center justify-end gap-2 border-t border-border-hairline px-5 py-4">
            <Dialog.Close className="min-h-[44px] cursor-pointer rounded-full border border-border-hairline bg-surface px-4 py-2 text-[13px] font-medium text-ink-primary hover:bg-subtle lg:min-h-[40px]">
              {t.common.cancel}
            </Dialog.Close>
            <button
              type="submit"
              form="account-form"
              disabled={isSaving}
              className="min-h-[44px] cursor-pointer rounded-full bg-cta-marigold px-5 py-2 text-[13px] font-semibold text-ink-on-bright transition-colors hover:bg-cta-marigold-hover disabled:opacity-50 lg:min-h-[40px]"
            >
              {isSaving
                ? t.common.saving
                : isEdit
                  ? t.accountModal.saveChanges
                  : t.accountModal.addAccountBtn}
            </button>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
};
