'use client'

import { type ReactNode, type RefObject, useEffect, useRef, useState } from 'react'
import { precisaBarraNoTopo, sincronizarRolagem } from '@/lib/relatorios/sincronizar-scroll'

/**
 * #3171 — repete a barra de rolagem horizontal NO TOPO de uma área larga, sincronizada com a de baixo,
 * para quem olha as primeiras linhas não precisar descer até o fim da tabela para arrastar.
 * Só aparece quando o conteúdo é mais largo que a área (some sozinha em tabela que cabe).
 */
export function useBarraRolagemTopo(area: RefObject<HTMLElement | null>, acharArea?: () => HTMLElement | null) {
  const topo = useRef<HTMLDivElement>(null)
  const [larguraConteudo, setLarguraConteudo] = useState(0)
  const [visivel, setVisivel] = useState(false)

  useEffect(() => {
    const alvo = acharArea ? acharArea() : area.current
    const barra = topo.current
    if (!alvo || !barra) return

    const medir = () => {
      setLarguraConteudo(alvo.scrollWidth)
      setVisivel(precisaBarraNoTopo(alvo.scrollWidth, alvo.clientWidth))
    }
    const deBaixoParaCima = () => {
      if (topo.current) sincronizarRolagem(alvo, topo.current)
    }
    const deCimaParaBaixo = () => sincronizarRolagem(barra, alvo)

    medir()
    const observador = new ResizeObserver(medir)
    observador.observe(alvo)
    if (alvo.firstElementChild) observador.observe(alvo.firstElementChild)
    alvo.addEventListener('scroll', deBaixoParaCima, { passive: true })
    barra.addEventListener('scroll', deCimaParaBaixo, { passive: true })
    return () => {
      observador.disconnect()
      alvo.removeEventListener('scroll', deBaixoParaCima)
      barra.removeEventListener('scroll', deCimaParaBaixo)
    }
  }, [area, acharArea])

  const barra = (
    <div
      ref={topo}
      data-testid="barra-rolagem-topo"
      aria-hidden="true"
      className={`custom-scrollbar overflow-x-auto overflow-y-hidden border-b border-app-border dark:border-app-border-dark ${visivel ? '' : 'hidden'}`}
    >
      <div style={{ width: larguraConteudo, height: 1 }} />
    </div>
  )
  return barra
}

/** A área que rola na horizontal é o pai direto da <table>. */
function acharAreaDaTabela(raiz: HTMLElement | null): HTMLElement | null {
  return raiz?.querySelector('table')?.parentElement ?? null
}

/** Para tabela feita à mão (<table> dentro de um div com overflow-x-auto): envolve o div e ganha a barra de cima. */
export function RolagemHorizontalComBarraNoTopo({ children }: { children: ReactNode }) {
  const raiz = useRef<HTMLDivElement>(null)
  const [acharArea] = useState(() => () => acharAreaDaTabela(raiz.current))
  const barra = useBarraRolagemTopo(raiz, acharArea)
  return (
    <div ref={raiz}>
      {barra}
      {children}
    </div>
  )
}
