import axios from 'axios'

/** The reason the server gave for refusing a request, or `fallback` when it gave none. */
export function apiErrorDetail(error: unknown, fallback: string): string {
  if (axios.isAxiosError(error) && typeof error.response?.data?.detail === 'string') {
    return error.response.data.detail
  }
  return fallback
}
