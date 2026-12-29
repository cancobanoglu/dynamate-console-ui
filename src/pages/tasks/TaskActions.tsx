import { useMutation, useQueryClient } from '@tanstack/react-query'
import { RotateCcw } from 'lucide-react'
import axios from 'axios'
import { useNavigate } from 'react-router-dom'
import { toast } from 'sonner'
import { isOver } from '../../domain/taskProgress'
import { useT } from '../../i18n/context'
import { tasksApi } from '../../lib/api'
import type { Task } from '../../types'

/** Stop a task that is under way, or run one again that did not make it. */
export function TaskActions({ task }: { task: Task }) {
  const t = useT()
  const navigate = useNavigate()
  const queryClient = useQueryClient()

  const cancel = useMutation({
    mutationFn: () => tasksApi.cancel(task.id),
    onSuccess: () => toast.success(t('task.cancel.done')),
    onError: (error) => toast.error(t(cameTooLate(error) ? 'task.cancel.tooLate' : 'task.cancel.failed')),
    onSettled: () => queryClient.invalidateQueries({ queryKey: ['tasks', task.id] }),
  })

  const rerun = useMutation({
    mutationFn: () => tasksApi.rerun(task.id),
    onSuccess: (newTask) => {
      queryClient.invalidateQueries({ queryKey: ['tasks'] })
      toast.success(t('task.rerun.started'))
      navigate(`/tasks/${newTask.id}`)
    },
    onError: () => toast.error(t('task.rerun.failed')),
  })

  if (!isOver(task)) {
    return (
      <button
        type="button"
        className="btn btn-danger btn-sm"
        disabled={cancel.isPending}
        onClick={() => {
          if (confirm(t('task.cancel.confirm'))) cancel.mutate()
        }}
      >
        {t('task.cancel')}
      </button>
    )
  }
  if (task.status === 'done') return null
  return (
    <button
      type="button"
      className="btn btn-secondary btn-sm"
      disabled={rerun.isPending}
      onClick={() => rerun.mutate()}
    >
      <RotateCcw size={13} />
      {rerun.isPending ? t('task.rerunning') : t('task.rerun')}
    </button>
  )
}

/** The task came to its end between the last look at it and the request to cancel it. */
function cameTooLate(error: unknown): boolean {
  return axios.isAxiosError(error) && error.response?.status === 409
}
