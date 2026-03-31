import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { Plus, FolderGit2, Edit2, ExternalLink } from 'lucide-react'
import { projectsApi } from '../../lib/api'
import { EmptyState } from '../../components/ui/EmptyState'
import { PageHeader } from '../../components/ui/PageHeader'
import { Modal } from '../../components/ui/Modal'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { slugify } from '../../lib/utils'
import type { ProjectCreateRequest } from '../../types'

const schema = z.object({
  name: z.string().min(1, 'Name is required'),
  slug: z.string().min(1, 'Slug is required'),
  repo_url: z.string().min(1, 'Repo URL is required'),
  default_branch: z.string().min(1),
  tech_stack: z.string().optional(),
  is_active: z.boolean(),
})
type FormValues = z.infer<typeof schema>

export function ProjectsPage() {
  const [modalOpen, setModalOpen] = useState(false)
  const queryClient = useQueryClient()

  const { data: projectsData, isLoading } = useQuery({
    queryKey: ['projects'],
    queryFn: () => projectsApi.list(),
  })
  const projects = projectsData?.items ?? []

  const {
    register,
    handleSubmit,
    reset,
    setValue,
    formState: { errors },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: { default_branch: 'main', is_active: true },
  })

  const mutation = useMutation({
    mutationFn: (data: FormValues) => {
      const payload: ProjectCreateRequest = {
        name: data.name,
        slug: data.slug,
        repo_url: data.repo_url,
        default_branch: data.default_branch,
        tech_stack: data.tech_stack || undefined,
      }
      return projectsApi.create(payload)
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['projects'] })
      toast.success('Project created')
      setModalOpen(false)
      reset()
    },
    onError: () => toast.error('Failed to create project'),
  })

  return (
    <div>
      <PageHeader
        title="Projects"
        subtitle="Manage repositories and project configurations"
        actions={
          <button
            className="btn btn-primary"
            onClick={() => setModalOpen(true)}
          >
            <Plus size={15} />
            New Project
          </button>
        }
      />

      {isLoading ? (
        <div className="py-16 text-center text-text-muted text-[13px]">
          Loading projects...
        </div>
      ) : projects.length === 0 ? (
        <div className="card">
          <EmptyState
            icon={FolderGit2}
            title="No projects yet"
            description="Add your first project to start managing repositories"
            action={{ label: '+ New Project', onClick: () => setModalOpen(true) }}
          />
        </div>
      ) : (
        <div className="grid grid-cols-3 gap-4">
          {projects.map((project) => (
            <div key={project.id} className="card flex flex-col gap-3">
              <div className="flex items-start justify-between">
                <div className="flex items-center gap-2">
                  <div className="w-8 h-8 rounded-[8px] bg-[#F8F7F4] border border-[#E8E6E0] flex items-center justify-center">
                    <FolderGit2 size={15} className="text-text-secondary" />
                  </div>
                  <div>
                    <p className="text-[14px] font-medium text-text-primary">
                      {project.name}
                    </p>
                    {project.repo_url && (
                      <a
                        href={project.repo_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-[11px] text-text-muted hover:text-text-secondary flex items-center gap-0.5"
                      >
                        <ExternalLink size={10} />
                        {project.repo_url
                          .replace('https://', '')
                          .replace('http://', '')}
                      </a>
                    )}
                  </div>
                </div>
                <span
                  className={`text-[10px] font-medium px-1.5 py-0.5 rounded-full ${
                    project.is_active
                      ? 'bg-green-50 text-green-700'
                      : 'bg-gray-100 text-gray-500'
                  }`}
                >
                  {project.is_active ? 'Active' : 'Inactive'}
                </span>
              </div>

              {project.tech_stack && (
                <p className="text-[12px] text-text-secondary">{project.tech_stack}</p>
              )}

              <div className="flex items-center gap-4 text-[12px] text-text-muted">
                <span>{project.agents?.length ?? 0} agent{(project.agents?.length ?? 0) !== 1 ? 's' : ''}</span>
                <span>{project.connections?.length ?? 0} connection{(project.connections?.length ?? 0) !== 1 ? 's' : ''}</span>
              </div>

              <div className="border-t border-[#E8E6E0] pt-3 mt-auto">
                <Link
                  to={`/projects/${project.id}`}
                  className="btn btn-secondary btn-sm w-full justify-center"
                >
                  <Edit2 size={13} />
                  Edit
                </Link>
              </div>
            </div>
          ))}
        </div>
      )}

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title="New Project"
        footer={
          <>
            <button
              className="btn btn-secondary"
              onClick={() => setModalOpen(false)}
            >
              Cancel
            </button>
            <button
              className="btn btn-primary"
              onClick={handleSubmit((d) => mutation.mutate(d as FormValues))}
              disabled={mutation.isPending}
            >
              {mutation.isPending ? 'Creating...' : 'Create Project'}
            </button>
          </>
        }
      >
        <div className="space-y-4">
          <div className="form-group">
            <label className="form-label">Name *</label>
            <input
              className={`input ${errors.name ? 'input-error' : ''}`}
              placeholder="e.g. Lumo Studio"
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
          <div className="grid grid-cols-2 gap-3">
            <div className="form-group">
              <label className="form-label">Repo URL *</label>
              <input
                className={`input ${errors.repo_url ? 'input-error' : ''}`}
                placeholder="https://gitlab.com/..."
                {...register('repo_url')}
              />
              {errors.repo_url && (
                <p className="form-error">{errors.repo_url.message}</p>
              )}
            </div>
            <div className="form-group">
              <label className="form-label">Default Branch</label>
              <input
                className="input"
                placeholder="main"
                {...register('default_branch')}
              />
            </div>
          </div>
          <div className="form-group">
            <label className="form-label">Tech Stack</label>
            <input
              className="input"
              placeholder="Python, Django, PostgreSQL"
              {...register('tech_stack')}
            />
          </div>
        </div>
      </Modal>
    </div>
  )
}
