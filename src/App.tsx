import { useEffect, useState } from 'react';
import { entradas } from './lib/content';
import { useRota } from './lib/router';
import { BarraTopo } from './components/BarraTopo';
import { PaletaBusca } from './components/PaletaBusca';
import { Inicio } from './pages/Inicio';
import { PaginaEntrada } from './pages/Entrada';
import { PaginaModulo, PaginaModulos } from './pages/Modulos';
import { PaginaGlossario } from './pages/Glossario';
import { PaginaMapa } from './pages/Mapa';
import { PaginaDesafios } from './pages/Desafios';
import { PaginaDesafio } from './pages/Desafio';
import { PaginaLabs } from './pages/Labs';
import { PaginaLab } from './pages/Lab';
import { NaoEncontrado } from './pages/NaoEncontrado';
import { REPO_URL } from './config';

function digitando(alvo: EventTarget | null) {
  const el = alvo as HTMLElement | null;
  return !!el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.isContentEditable);
}

export default function App() {
  const { partes, query } = useRota();
  const [busca, setBusca] = useState(false);
  const caminho = partes.join('/');

  useEffect(() => {
    window.scrollTo(0, 0);
    setBusca(false);
  }, [caminho]);

  useEffect(() => {
    const aoTeclar = (ev: KeyboardEvent) => {
      if ((ev.ctrlKey || ev.metaKey) && ev.key.toLowerCase() === 'k') {
        ev.preventDefault();
        setBusca((b) => !b);
      } else if (ev.key === '/' && !digitando(ev.target)) {
        ev.preventDefault();
        setBusca(true);
      }
    };
    window.addEventListener('keydown', aoTeclar);
    return () => window.removeEventListener('keydown', aoTeclar);
  }, []);

  const [secao, id] = partes;
  let pagina: React.ReactNode;
  if (!secao) pagina = <Inicio abrirBusca={() => setBusca(true)} />;
  else if (secao === 't' && id) pagina = <PaginaEntrada key={id} id={id} moduloId={query.get('m')} />;
  else if (secao === 'm' && id) pagina = <PaginaModulo key={id} id={id} />;
  else if (secao === 'm') pagina = <PaginaModulos />;
  else if (secao === 'glossario')
    pagina = <PaginaGlossario key={query.toString()} cat={query.get('cat')} tipo={query.get('tipo')} q={query.get('q')} />;
  else if (secao === 'grafo') pagina = <PaginaMapa key={query.get('foco') ?? ''} foco={query.get('foco')} />;
  else if (secao === 'd' && id) pagina = <PaginaDesafio key={id} id={id} />;
  else if (secao === 'd') pagina = <PaginaDesafios />;
  else if (secao === 'lab' && id) pagina = <PaginaLab key={id} id={id} />;
  else if (secao === 'lab') pagina = <PaginaLabs />;
  else pagina = <NaoEncontrado />;

  return (
    <>
      <BarraTopo rota={secao ?? ''} onBuscar={() => setBusca(true)} />
      <main className="principal">{pagina}</main>
      <footer className="rodape">
        <span>Infra Atlas · {entradas.length} páginas</span>
        <span>
          O conteúdo fica em <code>content/</code> e cada mudança é um commit ·{' '}
          <a href={REPO_URL} target="_blank" rel="noopener noreferrer">repositório</a>
        </span>
      </footer>
      {busca && <PaletaBusca fechar={() => setBusca(false)} />}
    </>
  );
}
