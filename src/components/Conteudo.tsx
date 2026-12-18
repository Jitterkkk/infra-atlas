import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { categoriaDe, porId } from '../lib/content';
import { checklists, useStore } from '../lib/storage';
import type { Cena as DadosCena, Fluxo as DadosFluxo, Hardware as DadosHardware, Medidores as DadosMedidores } from '../lib/visuais';
import { Cena } from './Cena';
import { Fluxo } from './Fluxo';
import { Hardware } from './Hardware';
import { Medidores } from './Medidores';
import { SeloCategoria, SeloTipo } from './Selos';

type Montado =
  | { el: HTMLElement; tipo: 'cena'; dados: DadosCena }
  | { el: HTMLElement; tipo: 'fluxo'; dados: DadosFluxo }
  | { el: HTMLElement; tipo: 'hardware'; dados: DadosHardware }
  | { el: HTMLElement; tipo: 'medidores'; dados: DadosMedidores };

function componente(v: Montado) {
  switch (v.tipo) {
    case 'cena':
      return <Cena dados={v.dados} />;
    case 'fluxo':
      return <Fluxo dados={v.dados} />;
    case 'hardware':
      return <Hardware dados={v.dados} />;
    case 'medidores':
      return <Medidores dados={v.dados} />;
  }
}

interface Previa {
  id: string;
  x: number;
  y: number;
  acima: boolean;
}

/**
 * Mostra HTML já sanitizado e liga os comportamentos interativos:
 * prévia ao passar o mouse nos links entre termos, botão "Copiar" nos comandos
 * checklists que lembram o que você já marcou e os blocos interativos (```cena, ```fluxo,
 * ```hardware, ```medidores).
 */
export function Conteudo({ html, chave }: { html: string; chave: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const [previa, setPrevia] = useState<Previa | null>(null);
  const marcados = useStore(checklists)[chave];
  const [visuais, setVisuais] = useState<Montado[]>([]);

  // blocos interativos: o markdown deixa um <div> com os dados em JSON e o React monta ali dentro
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const achados: Montado[] = [];
    el.querySelectorAll<HTMLElement>('.cena-raiz, .visual-raiz').forEach((n) => {
      try {
        if (n.classList.contains('cena-raiz')) achados.push({ el: n, tipo: 'cena', dados: JSON.parse(n.dataset.cena ?? '') });
        else achados.push({ el: n, tipo: n.dataset.tipo as Montado['tipo'], dados: JSON.parse(n.dataset.visual ?? '') } as Montado);
      } catch {
        n.textContent = 'Não foi possível montar este exemplo visual.';
      }
    });
    setVisuais(achados);
  }, [html]);

  // checklists: cada caixa ganha um índice e o estado marcado vem do navegador
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const feitos = new Set(marcados ?? []);
    el.querySelectorAll<HTMLInputElement>('input.chk').forEach((c, i) => {
      c.dataset.idx = String(i);
      c.checked = feitos.has(i);
      c.closest('li')?.classList.add('item-checklist');
    });
  }, [html, marcados]);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;

    const aoClicar = async (ev: MouseEvent) => {
      const botao = (ev.target as HTMLElement).closest<HTMLButtonElement>('button.copiar');
      if (!botao) return;
      const codigo = botao.closest('.codeblock')?.querySelector('code')?.textContent ?? '';
      try {
        await navigator.clipboard.writeText(codigo);
        botao.textContent = 'Copiado!';
      } catch {
        botao.textContent = 'Selecione e copie';
      }
      setTimeout(() => (botao.textContent = 'Copiar'), 1500);
    };

    const aoMudar = (ev: Event) => {
      const c = ev.target as HTMLInputElement;
      if (!c.matches('input.chk')) return;
      const idx = Number(c.dataset.idx);
      checklists.set((todos) => {
        const atual = new Set(todos[chave] ?? []);
        if (c.checked) atual.add(idx);
        else atual.delete(idx);
        return { ...todos, [chave]: [...atual].sort((a, b) => a - b) };
      });
    };

    let timer: number | undefined;
    const aoEntrar = (ev: MouseEvent) => {
      const a = (ev.target as HTMLElement).closest<HTMLAnchorElement>('a.wikilink');
      if (!a?.dataset.id) return;
      window.clearTimeout(timer);
      timer = window.setTimeout(() => {
        const r = a.getBoundingClientRect();
        const acima = r.bottom + 180 > window.innerHeight;
        setPrevia({
          id: a.dataset.id!,
          x: Math.min(Math.max(r.left, 12), window.innerWidth - 332),
          y: acima ? r.top - 8 : r.bottom + 8,
          acima,
        });
      }, 220);
    };
    const aoSair = (ev: MouseEvent) => {
      if ((ev.target as HTMLElement).closest('a.wikilink')) {
        window.clearTimeout(timer);
        setPrevia(null);
      }
    };

    el.addEventListener('click', aoClicar);
    el.addEventListener('change', aoMudar);
    el.addEventListener('mouseover', aoEntrar);
    el.addEventListener('mouseout', aoSair);
    return () => {
      window.clearTimeout(timer);
      el.removeEventListener('click', aoClicar);
      el.removeEventListener('change', aoMudar);
      el.removeEventListener('mouseover', aoEntrar);
      el.removeEventListener('mouseout', aoSair);
    };
  }, [chave]);

  useEffect(() => {
    const fechar = () => setPrevia(null);
    window.addEventListener('scroll', fechar, { passive: true });
    window.addEventListener('hashchange', fechar);
    return () => {
      window.removeEventListener('scroll', fechar);
      window.removeEventListener('hashchange', fechar);
    };
  }, []);

  const alvo = previa ? porId.get(previa.id) : undefined;

  return (
    <>
      <div ref={ref} className="prosa" dangerouslySetInnerHTML={{ __html: html }} />
      {visuais.map((v, i) => createPortal(componente(v), v.el, `${chave}-${i}`))}
      {previa && alvo && (
        <div
          className={`previa${previa.acima ? ' previa-acima' : ''}`}
          style={{ left: previa.x, top: previa.y, '--c': categoriaDe(alvo.categoria).cor } as React.CSSProperties}
          role="tooltip"
        >
          <div className="previa-selos">
            <SeloCategoria id={alvo.categoria} />
            {alvo.tipo !== 'termo' && <SeloTipo tipo={alvo.tipo} />}
          </div>
          <strong>{alvo.titulo}</strong>
          <p>{alvo.resumo}</p>
        </div>
      )}
    </>
  );
}
