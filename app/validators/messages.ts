import vine, { SimpleMessagesProvider } from '@vinejs/vine'

// Validation errors reach the user: they are written in Spanish
vine.messagesProvider = new SimpleMessagesProvider(
  {
    'required': 'Complete el campo "{{ field }}"',
    'string': 'Revise el campo "{{ field }}"',
    'email': 'El email no es válido',
    'minLength': 'El campo "{{ field }}" necesita al menos {{ min }} caracteres',
    'maxLength': 'El campo "{{ field }}" admite hasta {{ max }} caracteres',
    'username.regex': 'El usuario no puede tener espacios ni "@"',
    'enum': 'Revise el campo "{{ field }}"',
    'number': 'Revise el campo "{{ field }}"',
    'array': 'Revise el campo "{{ field }}"',
    'distinct': 'Hay valores repetidos en "{{ field }}"',
  },
  {
    email: 'Email',
    username: 'Usuario',
    firstName: 'Nombre',
    lastName: 'Apellido',
    phone: 'Teléfono',
    status: 'Estado',
    password: 'Contraseña',
    currentPassword: 'Contraseña actual',
    newPassword: 'Contraseña nueva',
    name: 'Nombre',
    description: 'Descripción',
  }
)
