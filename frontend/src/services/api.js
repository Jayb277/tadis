import axios from 'axios'
import { API_BASE_URL } from '../utils/constants'

export const api = axios.create({
  baseURL: API_BASE_URL,
  timeout: 15000,
})

export function normalizeApiError(error) {
  if (axios.isAxiosError(error)) {
    const status = error.response?.status
    let message =
      error.response?.data?.message ||
      error.response?.data?.error ||
      error.message ||
      'Request failed'

    if (!error.response && error.code === 'ERR_NETWORK') {
      message =
        'Network error: cannot reach the API. Start the backend on port 5000 (or set VITE_API_BASE_URL).'
    }

    return {
      isAxios: true,
      status,
      message,
      details: error.response?.data?.details,
      raw: error,
    }
  }

  return {
    isAxios: false,
    status: undefined,
    message: error?.message || 'Unexpected error',
    raw: error,
  }
}

