import '#validators/messages'
import securityConfig from '#config/security'
import vine from '@vinejs/vine'

export const newPassword = () =>
  vine.string().minLength(securityConfig.minPasswordLength).maxLength(200)

const userFields = {
  email: vine.string().trim().email().maxLength(255),
  // Without "@", so that it can never be mistaken for someone's email
  username: vine
    .string()
    .trim()
    .maxLength(50)
    .regex(/^[^@\s]+$/)
    .nullable()
    .optional(),
  firstName: vine.string().trim().maxLength(100),
  lastName: vine.string().trim().maxLength(100),
  phone: vine.string().trim().maxLength(30).nullable().optional(),
  status: vine.enum(['pending', 'active', 'suspended', 'inactive']),
  roleIds: vine.array(vine.number()).distinct(),
}

export const createUserValidator = vine.create({ ...userFields, password: newPassword() })
export const updateUserValidator = vine.create(userFields)
export const resetPasswordValidator = vine.create({ password: newPassword() })
export const changePasswordValidator = vine.create({
  currentPassword: vine.string().maxLength(200),
  newPassword: newPassword(),
})
