import { tema, useStore } from '../lib/storage';
import { Icone, type NomeIcone } from './Icone';

const LINKS: { href: string; rota: string; rotulo: string; icone: NomeIcone }[] = [
  { href: '#/', rota: '', rotulo: 'Início', icone: 'casa' },
  { href: '#/m', rota: 'm', rotulo: 'Módulos', icone: 'camadas' },
  { href: '#/glossario', rota: 'glossario', rotulo: 'Glossário', icone: 'livro' },
  { href: '#/grafo', rota: 'grafo', rotulo: 'Mapa', icone: 'grafo' },
  { href: '#/lab', rota: 'lab', rotulo: 'Laboratório', icone: 'frasco' },
  { href: '#/d', rota: 'd', rotulo: 'Desafios', icone: 'trofeu' },
];

function temaAtual(escolhido: 'light' | 'dark' | null): 'light' | 'dark' {
  if (escolhido) return escolhido;
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

export function BarraTopo({ rota, onBuscar }: { rota: string; onBuscar: () => void }) {
  const escolhido = useStore(tema);
  const atual = temaAtual(escolhido);

  const alternarTema = () => {
    const novo = atual === 'dark' ? 'light' : 'dark';
    tema.set(novo);
    document.documentElement.dataset.theme = novo;
  };

  return (
    <header className="topo">
      <div className="topo-interno">
        <a className="marca" href="#/">
          <svg width="26" height="26" viewBox="0 0 32 32" aria-hidden="true">
            <rect width="32" height="32" rx="8" fill="var(--accent)" />
            <g stroke="var(--accent-contraste)" strokeWidth="2" strokeLinecap="round">
              <line x1="10" y1="11" x2="21" y2="9" />
              <line x1="10" y1="11" x2="13" y2="22" />
              <line x1="21" y1="9" x2="13" y2="22" />
              <line x1="21" y1="9" x2="23" y2="21" />
            </g>
            <g fill="var(--accent-contraste)">
              <circle cx="10" cy="11" r="3" />
              <circle cx="21" cy="9" r="2.5" />
              <circle cx="13" cy="22" r="3" />
              <circle cx="23" cy="21" r="2" />
            </g>
          </svg>
          <span>Infra Atlas</span>
        </a>
        <nav className="nav" aria-label="Principal">
          {LINKS.map((l) => (
            <a key={l.href} href={l.href} className={rota === l.rota ? 'ativo' : ''} aria-current={rota === l.rota ? 'page' : undefined}>
              <Icone nome={l.icone} tamanho={16} />
              <span>{l.rotulo}</span>
            </a>
          ))}
        </nav>
        <div className="topo-acoes">
          <button type="button" className="botao-busca" onClick={onBuscar}>
            <Icone nome="busca" tamanho={16} />
            <span className="botao-busca-texto">Buscar…</span>
            <kbd>Ctrl K</kbd>
          </button>
          <button
            type="button"
            className="botao-icone"
            onClick={alternarTema}
            title={atual === 'dark' ? 'Usar tema claro' : 'Usar tema escuro'}
            aria-label={atual === 'dark' ? 'Usar tema claro' : 'Usar tema escuro'}
          >
            <Icone nome={atual === 'dark' ? 'sol' : 'lua'} />
          </button>
        </div>
      </div>
    </header>
  );
}
