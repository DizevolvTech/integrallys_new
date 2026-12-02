'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { toast } from 'sonner'
import { useApi } from '@/hooks/use-api'
import type { ApiListResponse } from '@/types/api'

export interface NotificationItem {
  id: string
  title: string
  description: string
  date: string
  timestamp: string
  href: string
  kind: 'agenda' | 'financeiro' | 'lista_espera' | 'pagamento' | 'prescricao' | 'chamado'
  read: boolean
  /** Detalhes do chamado da recepção (kind 'chamado'). */
  dados?: Record<string, unknown> | null
}

const ATUALIZAR_A_CADA_MS = 20_000

export function useNotificacoes() {
  const api = useApi()
  const [data, setData] = useState<NotificationItem[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  // Ids já vistos: chamado novo da recepção que chega com a tela aberta também aparece como aviso na tela.
  const vistos = useRef<Set<string> | null>(null)

  const load = useCallback(async (silencioso = false) => {
    if (!silencioso) setIsLoading(true)
    setError(null)
    try {
      const response = await api.get<ApiListResponse<NotificationItem>>('/api/notificacoes')
      const anteriores = vistos.current
      if (anteriores) {
        for (const item of response.data) {
          if (item.kind === 'chamado' && !item.read && !anteriores.has(item.id)) {
            toast.info(item.title, { description: item.description.split('\n')[0], duration: 10_000 })
          }
        }
      }
      vistos.current = new Set(response.data.map((item) => item.id))
      setData(response.data)
    } catch (err) {
      if (!silencioso) setError(err instanceof Error ? err.message : 'Erro ao carregar notificações')
    } finally {
      if (!silencioso) setIsLoading(false)
    }
  }, [api])

  useEffect(() => {
    void load()
  }, [load])

  // Chamado da recepção precisa chegar logo: confere a cada 20 s com a aba visível e ao voltar para a aba.
  useEffect(() => {
    const interval = window.setInterval(() => {
      if (document.visibilityState === 'visible') void load(true)
    }, ATUALIZAR_A_CADA_MS)
    const aoVoltar = () => {
      if (document.visibilityState === 'visible') void load(true)
    }
    document.addEventListener('visibilitychange', aoVoltar)
    window.addEventListener('focus', aoVoltar)

    return () => {
      window.clearInterval(interval)
      document.removeEventListener('visibilitychange', aoVoltar)
      window.removeEventListener('focus', aoVoltar)
    }
  }, [load])

  const markAsRead = async (id: string) => {
    await api.post('/api/notificacoes', { id })
    setData((current) => current.map((item) => (item.id === id ? { ...item, read: true } : item)))
  }

  const markAllAsRead = async () => {
    const ids = data.filter((item) => !item.read).map((item) => item.id)
    if (ids.length === 0) return
    await api.post('/api/notificacoes', { ids })
    setData((current) => current.map((item) => ({ ...item, read: true })))
  }

  const unreadCount = useMemo(() => data.filter((item) => !item.read).length, [data])

  return { data, isLoading, error, unreadCount, load, markAsRead, markAllAsRead }
}
