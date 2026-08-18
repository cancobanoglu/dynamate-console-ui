import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import {
  Plus,
  FolderGit2,
  GitBranch,
  AlertTriangle,
  Trash2,
  Settings,
  PowerOff,
  Power,
  Search,
} from 'lucide-react'
import { projectsApi } from '../../lib/api'
import { EmptyState } from '../../components/ui/EmptyState'
import { PageHeader } from '../../components/ui/PageHeader'
import { Drawer } from '../../components/ui/Drawer'
import { KebabMenu } from '../../components/ui/KebabMenu'
import { RelativeTime } from '../../components/ui/RelativeTime'
import { useForm, useFieldArray } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { slugify } from '../../lib/utils'
import type { Project, ProjectCreateRequest } from '../../types'

const SLUG_REGEX = /^[a-z0-9-]+$/

const repoRowSchema = z.object({
  slug: z
    .string()
    .min(1, 'Slug is required')
    .regex(SLUG_REGEX, 'Only lowercase letters, numbers, hyphens'),
  name: z.string().min(1, 'Name is required'),
  repo_url: z.string().min(1, 'Repo URL is required'),
  default_branch: z.string().min(1),
  tech_stack: z.string().optional(),
})

const schema = z.object({
  name: z.string().min(1, 'Name is required'),
  slug: z
    .string()
    .min(1, 'Slug is required')
    .regex(SLUG_REGEX, 'Only lowercase letters, numbers, hyphens'),
  description: z.string().optional(),
  conventions_md: z.string().optional(),
  is_active: z.boolean(),
  repositories: z.array(repoRowSchema),
})
type FormValues = z.infer<typeof schema>

// ─── Project Row ───────────────────────────────────────────────────────────────

function ProjectRow({ project }: { project: Project }) {
  const queryClient = useQueryClient()
  const navigate = useNavigate()

  const { data: metrics } = useQuery({
    queryKey: ['projects', project.id, 'metrics'],
    queryFn: () => projectsApi.getMetrics(project.id, { days: 7 }),
    retry: false,
  })

  const toggleMutation = useMutation({
    mutationFn: () =>
      projectsApi.update(project.id, { is_active: !project.is_active }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['projects'] })
      toast.success(project.is_active ? 'Project deactivated' : 'Project activated')
    },
    onError: () => toast.error('Failed to update project'),
  })

  const completed7d = useMemo(() => {
    if (!metrics?.daily_activity) return null
    return metrics.daily_activity.reduce((sum, d) => sum + d.done, 0)
  }, [metrics])

  const lastActivityDate = useMemo<string | null>(() => {
    if (!metrics?.daily_activity) return null
    const found = [...metrics.daily_activity]
      .reverse()
      .find((d) => d.done + d.failed > 0)
    return found?.date ?? null
  }, [metrics])

  const kebabItems = [
    {
      label: 'Settings',
      icon: <Settings size={13} />,
      onClick: (_e: React.MouseEvent) =>
        navigate(`/projects/${project.id}/settings`),
    },
    {
      label: project.is_active ? 'Deactivate' : 'Activate',
      icon: project.is_active ? <PowerOff size={13} /> : <Power size={13} />,
      onClick: (_e: React.MouseEvent) => toggleMutation.mutate(),
      danger: project.is_active,
    },
  ]

  return (
    <tr
      className="hover:bg-surface-muted cursor-pointer"
      onClick={() => navigate(`/projects/${project.id}/overview`)}
    >
      {/* Project name + description */}
      <td>
        <div className="flex items-center gap-3">
          <div className="flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-[8px] border border-border bg-bg">
            <FolderGit2 size={14} className="text-text-secondary" />
          </div>
          <div className="min-w-0">
            <p className="text-[13px] font-semibold text-text-primary leading-tight">
              {project.name}
            </p>
            {project.description && (
              <p className="text-[12px] text-text-muted line-clamp-1 mt-0.5">
                {project.description}
              </p>
            )}
          </div>
        </div>
      </td>

      {/* Status */}
      <td>
        <span
          className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[11px] font-semibold ${
            project.is_active
              ? 'border-green-200 bg-green-50 text-green-700'
              : 'border-gray-200 bg-gray-100 text-gray-500'
          }`}
        >
          {project.is_active ? 'Active' : 'Inactive'}
        </span>
      </td>

      {/* Resources */}
      <td>
        <div className="flex items-center gap-1.5 flex-wrap">
          {project.repositories.length === 0 ? (
            <span className="inline-flex items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-2 py-0.5 text-[11px] text-amber-700">
              <AlertTriangle size={10} />
              No repos
            </span>
          ) : (
            <span className="inline-flex items-center gap-1 rounded-full border border-border bg-bg px-2 py-0.5 text-[11px] text-text-secondary">
              <GitBranch size={10} />
              {project.repositories.length}{' '}
              {project.repositories.length !== 1 ? 'repos' : 'repo'}
            </span>
          )}
          <span className="rounded-full border border-border bg-bg px-2 py-0.5 text-[11px] text-text-secondary">
            {project.agents?.length ?? 0}{' '}
            {(project.agents?.length ?? 0) !== 1 ? 'agents' : 'agent'}
          </span>
          {(project.connections?.length ?? 0) > 0 && (
            <span className="rounded-full border border-border bg-bg px-2 py-0.5 text-[11px] text-text-secondary">
              {project.connections!.length} conn.
            </span>
          )}
        </div>
      </td>

      {/* Active Tasks */}
      <td className="text-right">
        <span className="text-[13px] font-medium text-text-primary tabular-nums">
          {metrics ? metrics.active_tasks : '—'}
        </span>
      </td>

      {/* Done (7d) */}
      <td className="text-right">
        <span className="text-[13px] font-medium text-text-primary tabular-nums">
          {completed7d !== null ? completed7d : '—'}
        </span>
      </td>

      {/* Last Activity */}
      <td>
        {lastActivityDate ? (
          <RelativeTime timestamp={`${lastActivityDate}T00:00:00Z`} />
        ) : (
          <span className="text-[13px] text-text-muted">No activity</span>
        )}
      </td>

      {/* Actions */}
      <td onClick={(e) => e.stopPropagation()}>
        <div className="flex justify-end">
          <KebabMenu items={kebabItems} />
        </div>
      </td>
    </tr>
  )
}

// ─── Page ─────────────────────────────────────────────────────────────────────

export function ProjectsPage() {
  const [drawerOpen, setDrawerOpen] = useState(false)
  const [search, setSearch] = useState('')
  const queryClient = useQueryClient()

  const { data: projectsData, isLoading } = useQuery({
    queryKey: ['projects'],
    queryFn: () => projectsApi.list(),
  })
  const projects = projectsData?.items ?? []

  const filtered = useMemo(() => {
    if (!search.trim()) return projects
    const q = search.toLowerCase()
    return projects.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        p.slug.toLowerCase().includes(q) ||
        (p.description ?? '').toLowerCase().includes(q)
    )
  }, [projects, search])

  const {
    register,
    handleSubmit,
    reset,
    setValue,
    control,
    formState: { errors },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: { is_active: true, repositories: [] },
  })

  const { fields, append, remove } = useFieldArray({
    control,
    name: 'repositories',
  })

  const mutation = useMutation({
    mutationFn: (data: FormValues) => {
      const repos = data.repositories.filter((r) => r.slug && r.name && r.repo_url)
      const payload: ProjectCreateRequest = {
        name: data.name,
        slug: data.slug,
        description: data.description || undefined,
        conventions_md: data.conventions_md || undefined,
        repositories:
          repos.length > 0
            ? repos.map((r) => ({
                slug: r.slug,
                name: r.name,
                repo_url: r.repo_url,
                default_branch: r.default_branch || 'main',
                tech_stack: r.tech_stack || undefined,
              }))
            : undefined,
      }
      return projectsApi.create(payload)
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['projects'] })
      toast.success('Project created')
      setDrawerOpen(false)
      reset()
    },
    onError: () => toast.error('Failed to create project'),
  })

  function openDrawer() {
    reset({ is_active: true, repositories: [] })
    setDrawerOpen(true)
  }

  return (
    <div>
      <PageHeader
        title="Projects"
        subtitle="Software systems — System map, PR impact, change sets, releases, and Ask Dynamate"
        actions={
          <button className="btn btn-primary" onClick={openDrawer}>
            <Plus size={15} />
            New Project
          </button>
        }
      />

      {/* Search */}
      <div className="relative mb-3 max-w-xs">
        <Search
          size={14}
          className="absolute left-3 top-1/2 -translate-y-1/2 text-text-muted pointer-events-none"
        />
        <input
          className="input pl-8"
          placeholder="Search projects..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </div>

      {isLoading ? (
        <div className="py-16 text-center text-text-muted text-[13px]">
          Loading projects...
        </div>
      ) : projects.length === 0 ? (
        <div className="card">
          <EmptyState
            icon={FolderGit2}
            title="No projects yet"
            description="Create your first project to start managing repositories and tasks"
            action={{ label: '+ New Project', onClick: openDrawer }}
          />
        </div>
      ) : (
        <div className="card p-0">
          <table>
            <thead>
              <tr>
                <th>Project</th>
                <th>Status</th>
                <th>Resources</th>
                <th className="text-right">Active Tasks</th>
                <th className="text-right">Done (7d)</th>
                <th>Last Activity</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {filtered.length === 0 ? (
                <tr>
                  <td
                    colSpan={7}
                    className="py-8 text-center text-[13px] text-text-muted"
                  >
                    No projects match &ldquo;{search}&rdquo;
                  </td>
                </tr>
              ) : (
                filtered.map((project) => (
                  <ProjectRow key={project.id} project={project} />
                ))
              )}
            </tbody>
          </table>
        </div>
      )}

      <Drawer
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        title="New Project"
        subtitle="Create a project and optionally add initial repositories"
        width={720}
        footer={
          <>
            <button
              className="btn btn-secondary"
              onClick={() => setDrawerOpen(false)}
            >
              Cancel
            </button>
            <button
              className="btn btn-primary"
              onClick={handleSubmit((d) => mutation.mutate(d))}
              disabled={mutation.isPending}
            >
              {mutation.isPending ? 'Creating...' : 'Create Project'}
            </button>
          </>
        }
      >
        <div className="space-y-5">
          <div className="grid grid-cols-2 gap-3">
            <div className="form-group">
              <label className="form-label">Name *</label>
              <input
                className={`input ${errors.name ? 'input-error' : ''}`}
                placeholder="e.g. Mobile Banking"
                {...register('name', {
                  onChange: (e) => setValue('slug', slugify(e.target.value)),
                })}
              />
              {errors.name && (
                <p className="form-error">{errors.name.message}</p>
              )}
            </div>
            <div className="form-group">
              <label className="form-label">Slug *</label>
              <input
                className={`input font-mono text-[13px] ${errors.slug ? 'input-error' : ''}`}
                {...register('slug')}
              />
              {errors.slug && (
                <p className="form-error">{errors.slug.message}</p>
              )}
            </div>
          </div>

          <div className="form-group">
            <label className="form-label">Description</label>
            <textarea
              className="input resize-y"
              rows={2}
              placeholder="Brief description of this project's scope"
              {...register('description')}
            />
          </div>

          <div className="form-group">
            <div className="flex items-baseline justify-between mb-1">
              <label className="form-label">Coding Conventions</label>
              <span className="text-[11px] text-text-muted">Markdown</span>
            </div>
            <textarea
              className="textarea textarea-mono"
              rows={10}
              placeholder="# Project-wide coding conventions&#10;&#10;- Use TypeScript strict mode&#10;- Prefer named exports over default exports&#10;- ..."
              {...register('conventions_md')}
            />
            <p className="mt-1 text-[11px] text-text-muted">
              Shared with agents as context for every task in this project.
            </p>
          </div>

          <div>
            <div className="mb-3 flex items-center justify-between">
              <div>
                <p className="text-[13px] font-semibold text-text-primary">
                  Initial Repositories
                </p>
                <p className="text-[12px] text-text-muted">
                  Optional — you can add repositories later from the project detail page.
                </p>
              </div>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() =>
                  append({
                    slug: '',
                    name: '',
                    repo_url: '',
                    default_branch: 'main',
                    tech_stack: '',
                  })
                }
              >
                <Plus size={13} />
                Add repository
              </button>
            </div>

            {fields.length === 0 && (
              <div className="rounded-lg border border-dashed border-border px-4 py-5 text-center text-[12px] text-text-muted">
                No repositories added. Click &ldquo;Add repository&rdquo; to include one.
              </div>
            )}

            <div className="space-y-3">
              {fields.map((field, index) => (
                <div
                  key={field.id}
                  className="rounded-lg border border-border bg-bg/50 p-4 relative"
                >
                  <button
                    type="button"
                    onClick={() => remove(index)}
                    className="absolute top-3 right-3 text-text-muted hover:text-red-500 transition-colors"
                  >
                    <Trash2 size={14} />
                  </button>
                  <div className="grid grid-cols-2 gap-3 pr-6">
                    <div className="form-group mb-0">
                      <label className="form-label">Name *</label>
                      <input
                        className={`input ${
                          errors.repositories?.[index]?.name ? 'input-error' : ''
                        }`}
                        placeholder="Backend API"
                        {...register(`repositories.${index}.name`, {
                          onChange: (e) =>
                            setValue(
                              `repositories.${index}.slug`,
                              slugify(e.target.value)
                            ),
                        })}
                      />
                      {errors.repositories?.[index]?.name && (
                        <p className="form-error">
                          {errors.repositories[index]?.name?.message}
                        </p>
                      )}
                    </div>
                    <div className="form-group mb-0">
                      <label className="form-label">Slug *</label>
                      <input
                        className={`input font-mono text-[12px] ${
                          errors.repositories?.[index]?.slug ? 'input-error' : ''
                        }`}
                        {...register(`repositories.${index}.slug`)}
                      />
                      {errors.repositories?.[index]?.slug && (
                        <p className="form-error">
                          {errors.repositories[index]?.slug?.message}
                        </p>
                      )}
                    </div>
                    <div className="form-group mb-0">
                      <label className="form-label">Repo URL *</label>
                      <input
                        className={`input ${
                          errors.repositories?.[index]?.repo_url ? 'input-error' : ''
                        }`}
                        placeholder="https://github.com/org/repo"
                        {...register(`repositories.${index}.repo_url`)}
                      />
                      {errors.repositories?.[index]?.repo_url && (
                        <p className="form-error">
                          {errors.repositories[index]?.repo_url?.message}
                        </p>
                      )}
                    </div>
                    <div className="form-group mb-0">
                      <label className="form-label">Default Branch</label>
                      <input
                        className="input"
                        placeholder="main"
                        {...register(`repositories.${index}.default_branch`)}
                      />
                    </div>
                    <div className="form-group mb-0 col-span-2">
                      <label className="form-label">Tech Stack</label>
                      <input
                        className="input"
                        placeholder="Python, FastAPI, PostgreSQL"
                        {...register(`repositories.${index}.tech_stack`)}
                      />
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </Drawer>
    </div>
  )
}
