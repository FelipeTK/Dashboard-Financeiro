export type PasswordRuleId =
  | 'minLength'
  | 'number'
  | 'uppercase'
  | 'lowercase'
  | 'special'
  | 'noSpaces'

export type PasswordRule = {
  id: PasswordRuleId
  label: string
  test: (password: string) => boolean
}

export const PASSWORD_RULES: PasswordRule[] = [
  {
    id: 'minLength',
    label: 'Mínimo 8 caracteres',
    test: (password) => password.length >= 8,
  },
  {
    id: 'number',
    label: 'Números',
    test: (password) => /\d/.test(password),
  },
  {
    id: 'uppercase',
    label: 'Letras maiúsculas',
    test: (password) => /[A-ZÀ-Ý]/.test(password),
  },
  {
    id: 'lowercase',
    label: 'Letras minúsculas',
    test: (password) => /[a-zà-ÿ]/.test(password),
  },
  {
    id: 'special',
    label: 'Caractere especial',
    test: (password) => /[^A-Za-zÀ-ÿ0-9\s]/.test(password),
  },
  {
    id: 'noSpaces',
    label: 'Sem espaços',
    test: (password) => password.length > 0 && !/\s/.test(password),
  },
]

export function evaluatePassword(password: string) {
  return PASSWORD_RULES.map((rule) => ({
    ...rule,
    passed: rule.test(password),
  }))
}

export function isPasswordStrong(password: string) {
  return PASSWORD_RULES.every((rule) => rule.test(password))
}
