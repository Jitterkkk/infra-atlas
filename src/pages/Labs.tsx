import { LABORATORIOS, labsDaPagina, NIVEL_LAB, TRILHAS } from '../lab';
import type { Laboratorio } from '../lab/tipos';
import { labsFeitos, useStore } from '../lib/storage';
import { GRUPO, ICONES } from '../components/Cena';
import { Icone } from '../components/Icone';

function IconeLab({ lab, tamanho = 44 }: { lab: Laboratorio; tamanho?: number }) {
  return (
    <svg className={`eq eq-${GRUPO[lab.icone]} lab-icone`} width={tamanho} height={tamanho} viewBox="-26 -26 52 52" aria-hidden="true">
      <circle r={24} className="eq-fundo" />
      <g className="eq-icone" transform="translate(-12 -12)">
        {ICONES[lab.icone]}
      </g>
    </svg>
  );
}

export function CartaoLab({ lab }: { lab: Laboratorio }) {
  const feitos = useStore(labsFeitos);
  const feito = feitos[lab.id];
  return (
    <a className={`cartao-lab${feito ? ' feito' : ''}`} href={`#/lab/${lab.id}`}>
      <span className="cartao-lab-topo">
        <IconeLab lab={lab} />
        <span className={`lab-nivel-selo ${lab.nivel}`}>{NIVEL_LAB[lab.nivel]}</span>
      </span>
      <strong>{lab.titulo}</strong>
      <span className="cartao-resumo">{lab.resumo}</span>
      <span className={`cartao-status ${feito ? 'aprovado' : 'novo'}`}>
        {feito ? (
          <>
            <Icone nome="check" tamanho={13} /> Terminado em {new Date(feito.concluidoEm).toLocaleDateString('pt-BR')}
          </>
        ) : (
          <>{lab.missoes.length} missões · mãos na massa</>
        )}
      </span>
    </a>
  );
}

export function PaginaLabs() {
  const feitos = useStore(labsFeitos);
  const total = LABORATORIOS.filter((l) => feitos[l.id]).length;
  return (
    <div className="pagina-labs">
      <header className="cabecalho-pagina">
        <h1>Laboratório</h1>
        <p>
          Uma rede de mentira que se comporta como uma de verdade. Ligue cabos, configure o roteador, instale a impressora, compartilhe pastas e
          conserte servidor. Cada laboratório é um chamado com missões: você digita os comandos reais (Windows e MikroTik) e vê os pacotes andando
          pelos cabos.
        </p>
      </header>

      <section className="lab-como">
        <div>
          <span className="lab-como-num">1</span>
          <strong>Leia o chamado</strong>
          <p>Cada laboratório começa com um problema real de escritório.</p>
        </div>
        <div>
          <span className="lab-como-num">2</span>
          <strong>Clique nos equipamentos</strong>
          <p>PC, celular, servidor, roteador e impressora abrem a tela deles: terminal, Windows, navegador, painel do roteador ou WinBox.</p>
        </div>
        <div>
          <span className="lab-como-num">3</span>
          <strong>Cumpra as missões</strong>
          <p>Errou? Ótimo, a rede mostra o erro como a de verdade. Dicas e resposta ficam a um clique.</p>
        </div>
      </section>

      <div className="cabecalho-secao">
        <h2>Laboratórios</h2>
        <span className="lab-contagem">
          {total} de {LABORATORIOS.length} terminados
        </span>
      </div>
      {TRILHAS.map((t) => (
        <section key={t.id} className="lab-trilha">
          <h3>{t.titulo}</h3>
          <p>{t.resumo}</p>
          <div className="grade-cartoes">
            {LABORATORIOS.filter((l) => l.trilha === t.id).map((l) => (
              <CartaoLab key={l.id} lab={l} />
            ))}
          </div>
        </section>
      ))}
      <p className="lab-aviso">
        A rede volta ao estado inicial quando você sai da página. Só fica guardado quais laboratórios você terminou (e isso entra no backup do
        progresso, na aba Desafios).
      </p>
    </div>
  );
}

/** Caixa na lateral das páginas: laboratórios que praticam aquele assunto. */
export function PratiqueNoLab({ id }: { id: string }) {
  const feitos = useStore(labsFeitos);
  const lista = labsDaPagina(id);
  if (!lista.length) return null;
  return (
    <section className="painel">
      <h3>Pratique no laboratório</h3>
      <div className="lista compacta">
        {lista.map((l) => (
          <a key={l.id} className="item-entrada" href={`#/lab/${l.id}`}>
            <span className="item-ponto lab-ponto" />
            <span className="item-texto">
              <span className="item-titulo">
                {l.titulo}
                {feitos[l.id] && <Icone nome="check" tamanho={14} />}
              </span>
              <span className="item-resumo">
                {NIVEL_LAB[l.nivel]} · {l.missoes.length} missões
              </span>
            </span>
          </a>
        ))}
      </div>
    </section>
  );
}
