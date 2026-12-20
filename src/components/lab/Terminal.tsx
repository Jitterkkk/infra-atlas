import { useEffect, useRef, useState, type KeyboardEvent } from 'react';
import type { LinhaSaida } from '../../lab/tipos';

/*
 * Terminal do laboratório: mostra a saída aos poucos (as respostas do ping
 * chegam uma a uma), guarda o histórico nas setas e aceita um comando sugerido
 * pelas missões ("Digitar no terminal").
 */
export function Terminal({
  linhas,
  prompt,
  historico,
  estilo,
  sugestao,
  intro,
  onEnviar,
}: {
  linhas: LinhaSaida[];
  prompt: string;
  historico: string[];
  estilo: 'windows' | 'routeros' | 'linux' | 'console';
  sugestao: { texto: string; chave: number } | null;
  /** Primeira linha, antes de qualquer comando (troca o texto padrão do estilo). */
  intro?: string;
  onEnviar: (linha: string) => void;
}) {
  const [entrada, setEntrada] = useState('');
  const [posHist, setPosHist] = useState<number | null>(null);
  const [mostradas, setMostradas] = useState(linhas.length);
  const fundo = useRef<HTMLDivElement>(null);
  const campo = useRef<HTMLInputElement>(null);

  // revela as linhas novas: tudo de uma vez até a próxima "pausa", depois espera um pouco
  useEffect(() => {
    if (mostradas > linhas.length) {
      setMostradas(linhas.length);
      return;
    }
    if (mostradas === linhas.length) return;
    let ate = mostradas;
    if (linhas[ate]?.pausa) ate++;
    while (ate < linhas.length && !linhas[ate].pausa) ate++;
    const espera = linhas[mostradas]?.pausa ? 330 : 0;
    const t = window.setTimeout(() => setMostradas(ate), espera);
    return () => window.clearTimeout(t);
  }, [linhas, mostradas]);

  useEffect(() => {
    const el = fundo.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [mostradas]);

  useEffect(() => {
    if (!sugestao) return;
    setEntrada(sugestao.texto);
    campo.current?.focus();
  }, [sugestao]);

  const ocupado = mostradas < linhas.length;

  const teclar = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      if (ocupado) return;
      const linha = entrada;
      setEntrada('');
      setPosHist(null);
      onEnviar(linha);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (!historico.length) return;
      const p = posHist === null ? historico.length - 1 : Math.max(0, posHist - 1);
      setPosHist(p);
      setEntrada(historico[p]);
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (posHist === null) return;
      const p = posHist + 1;
      if (p >= historico.length) {
        setPosHist(null);
        setEntrada('');
      } else {
        setPosHist(p);
        setEntrada(historico[p]);
      }
    } else if (e.key === 'l' && e.ctrlKey) {
      e.preventDefault();
      onEnviar('cls');
    }
  };

  return (
    <div className={`lab-terminal lab-terminal-${estilo}`} onClick={() => window.getSelection()?.isCollapsed && campo.current?.focus()}>
      <div className="lab-terminal-saida" ref={fundo} aria-live="polite">
        {linhas.length === 0 && (
          <div className="lab-term-linha dica">
            {intro ??
              (estilo === 'routeros'
              ? 'MikroTik RouterOS 7.16. Digite ajuda para ver os comandos.'
              : estilo === 'linux'
                ? 'Conectado por SSH. Digite ajuda para ver os comandos.'
                : 'Windows PowerShell. Digite ajuda para ver os comandos que funcionam aqui.')}
          </div>
        )}
        {linhas.slice(0, mostradas).map((l, i) => (
          <div key={i} className={`lab-term-linha ${l.tipo ?? ''}`}>
            {l.texto || ' '}
          </div>
        ))}
        <label className="lab-terminal-entrada">
          <span className="lab-prompt">{prompt}</span>
          <input
            ref={campo}
            value={entrada}
            onChange={(e) => setEntrada(e.target.value)}
            onKeyDown={teclar}
            spellCheck={false}
            autoComplete="off"
            autoCapitalize="off"
            aria-label={`Comando (${prompt})`}
          />
        </label>
      </div>
    </div>
  );
}
