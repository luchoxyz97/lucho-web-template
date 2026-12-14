import vine from '@vinejs/vine'

export const loginValidator = vine.create({
  username: vine.string().trim().maxLength(255),
  password: vine.string().maxLength(200),
})
