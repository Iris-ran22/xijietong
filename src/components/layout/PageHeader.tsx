/** 页面顶部标题栏：高 56px，滚动时吸顶 */
export default function PageHeader({ title, subtitle }: { title: string; subtitle?: string }) {
  return (
    <header className="sticky top-0 z-10 -mx-4 mb-3 flex h-14 items-center bg-bg/90 px-4 backdrop-blur">
      <div className="flex items-baseline gap-2">
        <h1 className="text-[22px] leading-tight font-bold text-ink">{title}</h1>
        {subtitle && <p className="truncate text-xs text-ink-3">{subtitle}</p>}
      </div>
    </header>
  )
}
