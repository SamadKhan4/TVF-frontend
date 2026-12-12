import { createMockApi } from './mockApi.js'

export const createAdapter = () => createMockApi({ settings: window.localStorage, session: window.sessionStorage })
