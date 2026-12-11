import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react'
import type { Session, User } from '@supabase/supabase-js'
import { setRememberMePreference } from '../lib/authStorage'
import { setAppCurrency } from '../lib/currencyStore'
import { isSupabaseConfigured, supabase } from '../lib/supabase'
import type { Tables } from '../types/database'

type Profile = Tables<'profiles'>

type AuthResult = { error: string | null }
type SignUpResult = { error: string | null; needsVerification: boolean }

type AuthContextValue = {
  session: Session | null
  user: User | null
  profile: Profile | null
  loading: boolean
  configured: boolean
  signIn: (email: string, password: string, rememberMe: boolean) => Promise<AuthResult>
  signUp: (
    email: string,
    password: string,
    fullName: string,
    rememberMe: boolean,
  ) => Promise<SignUpResult>
  verifyEmailOtp: (email: string, token: string) => Promise<AuthResult>
  resendSignupOtp: (email: string) => Promise<AuthResult>
  sendPhoneOtp: (phone: string) => Promise<AuthResult>
  verifyPhoneOtp: (phone: string, token: string) => Promise<AuthResult>
  signOut: () => Promise<void>
  refreshProfile: () => Promise<void>
}

const AuthContext = createContext<AuthContextValue | null>(null)

function mapAuthError(message?: string | null) {
  if (!message) return null
  const lower = message.toLowerCase()
  if (lower.includes('invalid login')) return 'E-mail ou senha incorretos.'
  if (lower.includes('user already registered')) return 'Já existe uma conta com este e-mail.'
  if (lower.includes('email not confirmed')) {
    return 'Confirme seu e-mail com o código enviado antes de entrar.'
  }
  if (lower.includes('token') || lower.includes('otp') || lower.includes('expired')) {
    return 'Código inválido ou expirado. Tente novamente ou reenvie.'
  }
  if (lower.includes('phone') && lower.includes('provider')) {
    return 'SMS ainda não está configurado no projeto. Ative o provedor de telefone no Supabase (Twilio).'
  }
  if (lower.includes('unsupported phone') || lower.includes('phone provider')) {
    return 'SMS ainda não está configurado no projeto. Ative o provedor de telefone no Supabase (Twilio).'
  }
  if (lower.includes('rate limit') || lower.includes('security purposes')) {
    return 'Aguarde alguns segundos antes de solicitar um novo código.'
  }
  return message
}

async function fetchProfile(userId: string) {
  const { data, error } = await supabase
    .from('profiles')
    .select('*')
    .eq('id', userId)
    .maybeSingle()

  if (error) throw error
  return data
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null)
  const [profile, setProfile] = useState<Profile | null>(null)
  const [loading, setLoading] = useState(true)

  const refreshProfile = useCallback(async () => {
    if (!session?.user?.id) {
      setProfile(null)
      return
    }
    const data = await fetchProfile(session.user.id)
    setProfile(data)
    if (data?.currency) setAppCurrency(data.currency)
  }, [session?.user?.id])

  useEffect(() => {
    if (!isSupabaseConfigured) {
      setLoading(false)
      return
    }

    let mounted = true

    supabase.auth.getSession().then(async ({ data }) => {
      if (!mounted) return
      setSession(data.session)
      if (data.session?.user) {
        try {
          const profileData = await fetchProfile(data.session.user.id)
          if (mounted) {
            setProfile(profileData)
            if (profileData?.currency) setAppCurrency(profileData.currency)
          }
        } catch {
          if (mounted) setProfile(null)
        }
      }
      if (mounted) setLoading(false)
    })

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      setSession(nextSession)
      if (!nextSession?.user) {
        setProfile(null)
        setLoading(false)
        return
      }

      void fetchProfile(nextSession.user.id)
        .then((profileData) => {
          if (mounted) {
            setProfile(profileData)
            if (profileData?.currency) setAppCurrency(profileData.currency)
          }
        })
        .catch(() => {
          if (mounted) setProfile(null)
        })
        .finally(() => {
          if (mounted) setLoading(false)
        })
    })

    return () => {
      mounted = false
      subscription.unsubscribe()
    }
  }, [])

  const signIn = useCallback(async (email: string, password: string, rememberMe: boolean) => {
    setRememberMePreference(rememberMe)
    const { error } = await supabase.auth.signInWithPassword({ email, password })
    return { error: mapAuthError(error?.message) }
  }, [])

  const signUp = useCallback(
    async (email: string, password: string, fullName: string, rememberMe: boolean) => {
      setRememberMePreference(rememberMe)
      const { data, error } = await supabase.auth.signUp({
        email,
        password,
        options: {
          data: { full_name: fullName },
        },
      })

      if (error) {
        return { error: mapAuthError(error.message), needsVerification: false }
      }

      const needsVerification = !data.session
      return { error: null, needsVerification }
    },
    [],
  )

  const verifyEmailOtp = useCallback(async (email: string, token: string) => {
    const { error } = await supabase.auth.verifyOtp({
      email,
      token,
      type: 'signup',
    })

    if (error) {
      const retry = await supabase.auth.verifyOtp({
        email,
        token,
        type: 'email',
      })
      return { error: mapAuthError(retry.error?.message ?? error.message) }
    }

    return { error: null }
  }, [])

  const resendSignupOtp = useCallback(async (email: string) => {
    const { error } = await supabase.auth.resend({
      type: 'signup',
      email,
    })
    return { error: mapAuthError(error?.message) }
  }, [])

  const sendPhoneOtp = useCallback(async (phone: string) => {
    const { error } = await supabase.auth.signInWithOtp({ phone })
    return { error: mapAuthError(error?.message) }
  }, [])

  const verifyPhoneOtp = useCallback(async (phone: string, token: string) => {
    const { error } = await supabase.auth.verifyOtp({
      phone,
      token,
      type: 'sms',
    })
    return { error: mapAuthError(error?.message) }
  }, [])

  const signOut = useCallback(async () => {
    await supabase.auth.signOut()
    setProfile(null)
  }, [])

  const value = useMemo(
    () => ({
      session,
      user: session?.user ?? null,
      profile,
      loading,
      configured: isSupabaseConfigured,
      signIn,
      signUp,
      verifyEmailOtp,
      resendSignupOtp,
      sendPhoneOtp,
      verifyPhoneOtp,
      signOut,
      refreshProfile,
    }),
    [
      session,
      profile,
      loading,
      signIn,
      signUp,
      verifyEmailOtp,
      resendSignupOtp,
      sendPhoneOtp,
      verifyPhoneOtp,
      signOut,
      refreshProfile,
    ],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used within AuthProvider')
  return ctx
}
