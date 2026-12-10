import { z } from 'zod'

export const email = z.email('Enter a valid email address.')
export const password = z.string().min(8, 'Use at least 8 characters.')
export const required = (message) => z.string().trim().min(1, message)
export const loginSchema = z.object({ email, password: z.string().min(1, 'Enter your password.') })
export const registerSchema = z.object({
  name: required('Enter your name.'), studioName: required('Enter the studio name.'), email, password,
})
export const forgotSchema = z.object({ email })
export const resetSchema = z.object({ password, confirmPassword: z.string().min(1, 'Confirm your password.') })
  .refine((values) => values.password === values.confirmPassword, { message: 'Passwords must match.', path: ['confirmPassword'] })
