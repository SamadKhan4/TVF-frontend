export const demoMode = import.meta.env.MODE === 'demo' || import.meta.env.MODE === 'client-review'
export const apiBaseUrl = import.meta.env.VITE_API_BASE_URL || (import.meta.env.MODE === 'api' ? 'http://localhost:5000/api/v1' : '')
