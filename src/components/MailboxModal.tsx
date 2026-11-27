import React, { useEffect, useState } from 'react';
import { AlertTriangle, CheckCircle2, Coins, Mail, X, Zap } from 'lucide-react';
import type { HouseBillState } from '../types/game';
import { BILL_CYCLE_MS, formatRemainingDuration } from '../services/lifeSystems';

interface MailboxModalProps {
  isOpen: boolean;
  billState: HouseBillState;
  coins: number;
  onClose: () => void;
  onPayBill: () => void;
}

export const MailboxModal: React.FC<MailboxModalProps> = ({
  isOpen,
  billState,
  coins,
  onClose,
  onPayBill,
}) => {
  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    if (!isOpen) return;
    setNowMs(Date.now());
    const id = window.setInterval(() => setNowMs(Date.now()), 5000);
    return () => window.clearInterval(id);
  }, [isOpen]);

  if (!isOpen) return null;

  const bill = billState.currentBill;
  const hasUnpaid = Boolean(bill && !bill.paid);
  const overdueMs = bill ? bill.dueAt - nowMs : 0;
  const nextCycleMs = Math.max(0, billState.cycleStartAt + BILL_CYCLE_MS - nowMs);

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center p-4 bg-[#1B1612]/65 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label="Correio e Contas da Casa"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-md bg-[#FAF7F2] border border-[#DFD5C5] rounded-3xl shadow-2xl overflow-hidden flex flex-col">
        <div className="px-5 py-4 border-b border-[#E5DDD0] bg-[#F5EFE6] flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <Mail className="w-5 h-5 text-amber-700" />
            <div>
              <h2 className="font-display font-bold text-lg text-[#2B2520]">
                Correio · Contas da Casa
              </h2>
              <p className="text-xs text-[#6C6054]">
                Ciclo real de 3 dias (72h) · Prazo de 24h
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar correio"
            className="p-2 rounded-xl text-[#6C6054] hover:text-[#2B2520] hover:bg-[#E5DDD0]/60 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          {/* Power & Water Status */}
          <div
            className={`rounded-2xl p-3.5 border flex items-start gap-3 ${
              billState.powerWaterCut
                ? 'bg-rose-50 border-rose-200 text-rose-900'
                : 'bg-emerald-50 border-emerald-200 text-emerald-900'
            }`}
          >
            {billState.powerWaterCut ? (
              <AlertTriangle className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
            ) : (
              <Zap className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
            )}
            <div className="text-xs leading-relaxed">
              <p className="font-bold">
                {billState.powerWaterCut
                  ? 'Luz e Água Cortadas Temporariamente!'
                  : 'Luz e Água Funcionando Normalmente'}
              </p>
              <p className="mt-0.5 opacity-90">
                {billState.powerWaterCut
                  ? 'PC, Fliperama e banhos quentes/relaxantes estão bloqueados até quitar a conta abaixo.'
                  : 'Todas as instalações elétricas e hidráulicas estão ativas.'}
              </p>
            </div>
          </div>

          {hasUnpaid && bill ? (
            <div className="bg-white border border-amber-300 rounded-2xl p-4 space-y-3 shadow-xs">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h3 className="font-display font-bold text-base text-[#2B2520]">
                    Fatura de Luz &amp; Água
                  </h3>
                  <p className="text-xs text-[#6C6054] mt-0.5">{bill.breakdown}</p>
                </div>
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-amber-100 text-amber-900 text-sm font-bold tabular-nums shrink-0">
                  <Coins className="w-3.5 h-3.5" />
                  {bill.amount}
                </span>
              </div>

              <div className="text-xs text-[#5C5044] bg-[#F5EFE6] rounded-xl px-3 py-2">
                {overdueMs > 0 ? (
                  <span>
                    Prazo restante antes do corte:{' '}
                    <strong className="text-amber-800 tabular-nums">
                      {formatRemainingDuration(overdueMs)}
                    </strong>
                  </span>
                ) : (
                  <span className="text-rose-700 font-bold">
                    Conta vencida! Pague agora para religar luz e água.
                  </span>
                )}
              </div>

              <button
                type="button"
                disabled={coins < bill.amount}
                onClick={onPayBill}
                className="w-full py-2.5 rounded-xl bg-amber-600 text-white text-xs font-bold hover:bg-amber-700 disabled:opacity-45 disabled:cursor-not-allowed transition-colors cursor-pointer"
              >
                {coins < bill.amount
                  ? `Moedas insuficientes (${coins}/${bill.amount})`
                  : `Pagar Conta (${bill.amount} moedas)`}
              </button>
            </div>
          ) : (
            <div className="bg-white border border-[#E5DDD0] rounded-2xl p-4 flex items-start gap-3">
              <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
              <div className="text-xs text-[#5C5044] leading-relaxed">
                <p className="font-bold text-[#2B2520]">Nenhuma conta em aberto!</p>
                <p className="mt-1">
                  Próxima fatura proporcional aos móveis da casa chegará em{' '}
                  <strong className="tabular-nums text-[#2B2520]">
                    {formatRemainingDuration(nextCycleMs)}
                  </strong>
                  .
                </p>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
