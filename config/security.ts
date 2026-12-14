const securityConfig = {
  // true: whoever receives a password from an administrator (new user or reset)
  // has to choose their own before doing anything else.
  forcePasswordChange: true,

  minPasswordLength: 8,
}

export default securityConfig
