import { PieChart, Pie, Cell, ResponsiveContainer } from 'recharts'
import { cn } from '../../lib/utils'

interface DonutChartEntry {
  name: string
  value: number
  color: string
}

interface DonutChartProps {
  data: DonutChartEntry[]
  centerLabel?: string
  centerSub?: string
  className?: string
  size?: number
}

export function DonutChart({
  data,
  centerLabel,
  centerSub,
  className,
  size = 160,
}: DonutChartProps) {
  return (
    <div className={cn('flex flex-col items-center', className)}>
      <div className="relative" style={{ width: size, height: size }}>
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie
              data={data}
              cx="50%"
              cy="50%"
              innerRadius={size * 0.32}
              outerRadius={size * 0.45}
              paddingAngle={2}
              dataKey="value"
              strokeWidth={0}
            >
              {data.map((entry, index) => (
                <Cell key={`cell-${index}`} fill={entry.color} />
              ))}
            </Pie>
          </PieChart>
        </ResponsiveContainer>
        {centerLabel && (
          <div className="absolute inset-0 flex flex-col items-center justify-center">
            <span className="text-xl font-bold leading-none text-text-primary">
              {centerLabel}
            </span>
            {centerSub && (
              <span className="mt-0.5 text-xs text-text-muted">{centerSub}</span>
            )}
          </div>
        )}
      </div>

      <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1 mt-3">
        {data.map((entry) => (
          <div key={entry.name} className="flex items-center gap-1.5">
            <span
              className="inline-block h-2 w-2 rounded-full"
              style={{ backgroundColor: entry.color }}
            />
            <span className="text-xs text-text-secondary">
              {entry.name}: {entry.value}
            </span>
          </div>
        ))}
      </div>
    </div>
  )
}
