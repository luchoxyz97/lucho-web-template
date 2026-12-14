import '#validators/messages'
import { PERMISSIONS } from '#services/permissions'
import vine from '@vinejs/vine'

export const roleValidator = vine.create({
  name: vine.string().trim().maxLength(50),
  description: vine.string().trim().maxLength(255).nullable().optional(),
  permissions: vine.array(vine.enum(PERMISSIONS)).distinct(),
})
