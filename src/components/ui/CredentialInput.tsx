import { useState } from 'react'
import { Eye, EyeOff } from 'lucide-react'
import { cn } from '../../lib/utils'

interface CredentialInputProps
  extends React.InputHTMLAttributes<HTMLInputElement> {
  error?: string
}

export function CredentialInput({ error, className, ...props }: CredentialInputProps) {
  const [visible, setVisible] = useState(false)

  return (
    <div className="relative">
      <input
        type={visible ? 'text' : 'password'}
        className={cn('input pr-10', error && 'input-error', className)}
        {...props}
      />
      <button
        type="button"
        onClick={() => setVisible((v) => !v)}
        className="absolute right-3 top-1/2 -translate-y-1/2 text-text-muted hover:text-text-secondary"
      >
        {visible ? <EyeOff size={15} /> : <Eye size={15} />}
      </button>
      {error && <p className="form-error mt-1">{error}</p>}
    </div>
  )
}
