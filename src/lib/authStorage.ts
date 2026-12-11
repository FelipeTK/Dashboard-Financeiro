const REMEMBER_KEY = 'prisma-remember-me'

export function setRememberMePreference(remember: boolean) {
  localStorage.setItem(REMEMBER_KEY, remember ? '1' : '0')
}

export function getRememberMePreference() {
  return localStorage.getItem(REMEMBER_KEY) !== '0'
}

function activeStorage() {
  return getRememberMePreference() ? localStorage : sessionStorage
}

/** Persiste sessão no localStorage ou só na aba (sessionStorage). */
export const authStorage = {
  getItem: (key: string) => {
    const fromActive = activeStorage().getItem(key)
    if (fromActive != null) return fromActive
    return localStorage.getItem(key) ?? sessionStorage.getItem(key)
  },
  setItem: (key: string, value: string) => {
    const remember = getRememberMePreference()
    const target = remember ? localStorage : sessionStorage
    const other = remember ? sessionStorage : localStorage
    target.setItem(key, value)
    other.removeItem(key)
  },
  removeItem: (key: string) => {
    localStorage.removeItem(key)
    sessionStorage.removeItem(key)
  },
}
