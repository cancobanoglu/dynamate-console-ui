import { CircleCheck, X } from 'lucide-react'
import { Tag } from './Tag'

/** Whether an agent or a project is in use. */
export function ActiveTag({ active }: { active: boolean }) {
  return active ? (
    <Tag tone="good" icon={<CircleCheck size={12} className="shrink-0" />}>
      Active
    </Tag>
  ) : (
    <Tag icon={<X size={12} className="shrink-0" />}>Inactive</Tag>
  )
}
