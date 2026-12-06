import { ShieldAlert } from 'lucide-react'
import { useT } from '../../i18n/context'

/**
 * The gate in front of every outward write.
 *
 * House rule, stated by the user in exactly these terms: anything that
 * POSTs or pushes toward Azure gets a dialog, with no exceptions; reads
 * never do. The body must say concretely what will happen on the provider —
 * a dialog that says "are you sure?" without saying about what teaches
 * people to click through it.
 */
export function ConfirmDialog({
  open,
  body,
  busy,
  onConfirm,
  onCancel,
}: {
  open: boolean
  body: string
  busy?: boolean
  onConfirm: () => void
  onCancel: () => void
}) {
  const t = useT()
  if (!open) return null
  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/30 p-4" onClick={onCancel}>
      <div
        className="w-full max-w-md rounded-xl border border-border bg-surface p-4 shadow-2xl"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="mb-2 flex items-center gap-2">
          <ShieldAlert size={16} className="text-amber-600" />
          <span className="text-[13.5px] font-semibold text-text-primary">{t('confirm.title')}</span>
        </div>
        <p className="mb-4 text-[12.5px] leading-relaxed text-text-secondary">{body}</p>
        <div className="flex items-center justify-end gap-2">
          <button className="btn btn-secondary btn-sm" onClick={onCancel} disabled={busy}>
            {t('confirm.cancel')}
          </button>
          <button className="btn btn-primary btn-sm" onClick={onConfirm} disabled={busy}>
            {t('confirm.proceed')}
          </button>
        </div>
      </div>
    </div>
  )
}
