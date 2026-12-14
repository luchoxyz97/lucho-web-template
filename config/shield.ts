import { defineConfig } from '@adonisjs/shield'

export default defineConfig({
  // Every request that changes data needs the token of the XSRF-TOKEN cookie (see core/ajax.ts)
  csrf: {
    enabled: true,
    exceptRoutes: [],
    enableXsrfCookie: true,
    methods: ['POST', 'PUT', 'PATCH', 'DELETE'],
  },

  // The view uses inline styles from the libraries: a policy has to be written with care
  csp: { enabled: false },

  xFrame: { enabled: true, action: 'DENY' },
  hsts: { enabled: true, maxAge: '180 days' },
  contentTypeSniffing: { enabled: true },
})
