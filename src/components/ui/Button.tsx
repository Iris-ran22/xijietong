import type { ButtonHTMLAttributes } from 'react'

type Variant = 'primary' | 'secondary' | 'ghost' | 'danger'
type Size = 'sm' | 'md' | 'lg'

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant
  size?: Size
  /** 占满整行 */
  block?: boolean
}

const VARIANTS: Record<Variant, string> = {
  primary: 'bg-primary text-white shadow-[var(--shadow-card)]',
  secondary: 'bg-primary-soft text-primary',
  ghost: 'bg-transparent text-primary',
  danger: 'bg-error-soft text-error',
}

const SIZES: Record<Size, string> = {
  sm: 'h-9 px-3 text-sm',
  md: 'h-12 px-5 text-[15px]',
  lg: 'h-14 px-6 text-base',
}

/** 通用按钮：primary 主按钮 / secondary 浅底 / ghost 文字 / danger 危险（规范见 docs/03 第五节） */
export default function Button({ variant = 'primary', size = 'md', block = false, className = '', type = 'button', ...rest }: ButtonProps) {
  return (
    <button
      type={type}
      className={`inline-flex select-none items-center justify-center gap-2 rounded-2xl font-semibold transition-transform active:scale-[0.97] disabled:pointer-events-none disabled:opacity-50 ${VARIANTS[variant]} ${SIZES[size]} ${block ? 'w-full' : ''} ${className}`}
      {...rest}
    />
  )
}
