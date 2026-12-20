import { useState } from 'react';
import { caminhoDe, carimbo, descreverGatilho, executarTarefa, habilitarTarefa, instancias, mudarGatilho, mudarRegra, NOME_REGRA, pararTarefa, proximaExecucao, rotuloMinutos } from '../../lab/desempenho';
import type { Desempenho, GatilhoTarefa, RegraInstancia, TarefaAgendada } from '../../lab/tipos';
import type { PropsTela } from './TelasWindows';

/*
 * Agendador de Tarefas do Windows (taskschd.msc): a árvore de pastas, a lista
 * de tarefas, as abas da tarefa selecionada (Geral, Disparadores, Ações,
 * Configurações, Histórico), o painel Ações (Executar, Finalizar, Desabilitar)
 * e a janela Editar Disparador.
 */

type AbaTarefa = 'geral' | 'disparadores' | 'acoes' | 'config' | 'historico';
const ABAS: [AbaTarefa, string][] = [
  ['geral', 'Geral'],
  ['disparadores', 'Disparadores'],
  ['acoes', 'Ações'],
  ['config', 'Configurações'],
  ['historico', 'Histórico'],
];

const RESULTADO: Record<string, string> = {
  '0x0': 'A operação foi concluída com êxito. (0x0)',
  '0x41301': 'A tarefa está em execução. (0x41301)',
  '0x41306': 'A última execução da tarefa foi encerrada pelo usuário. (0x41306)',
  '0x1': 'Função incorreta. (0x1)',
};

const REPETICOES = [5, 10, 15, 30, 60];

/** Pastas da biblioteca, em árvore: "\\ERP\\" vira ["ERP"]. */
function pastasDe(de: Desempenho): string[] {
  const todas = new Set<string>();
  for (const t of de.tarefas) {
    const partes = t.pasta.split('\\').filter(Boolean);
    partes.forEach((_, i) => todas.add(`\\${partes.slice(0, i + 1).join('\\')}\\`));
  }
  return ['\\', ...[...todas].sort()];
}

const nomePasta = (p: string) => (p === '\\' ? 'Biblioteca do Agendador de Tarefas' : p.split('\\').filter(Boolean).pop()!);
const nivel = (p: string) => (p === '\\' ? 0 : p.split('\\').filter(Boolean).length);

function EditarDisparador({ g, fechar, salvar }: { g: GatilhoTarefa; fechar: () => void; salvar: (g: GatilhoTarefa) => void }) {
  const [tipo, setTipo] = useState(g.tipo);
  const [data, setData] = useState(g.data);
  const [hora, setHora] = useState(g.hora);
  const [repete, setRepete] = useState(!!g.repetirMin);
  const [min, setMin] = useState(g.repetirMin ?? 60);
  const horaOk = /^([01]\d|2[0-3]):[0-5]\d$/.test(hora);
  const dataOk = /^\d{2}\/\d{2}\/\d{4}$/.test(data);
  return (
    <div className="ag-dialogo" role="dialog" aria-labelledby="ag-ed-titulo">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (!horaOk || !dataOk) return;
          salvar({ tipo, data, hora, repetirMin: repete ? min : undefined });
        }}
      >
        <strong id="ag-ed-titulo">Editar Disparador</strong>
        <label className="ag-linha">
          Iniciar a tarefa:
          <select disabled defaultValue="agenda">
            <option value="agenda">Em um agendamento</option>
          </select>
        </label>
        <fieldset>
          <legend>Configurações</legend>
          <div className="ag-config">
            <div className="ag-radios">
              <label>
                <input type="radio" name="ag-tipo" checked={tipo === 'uma-vez'} onChange={() => setTipo('uma-vez')} /> Uma vez
              </label>
              <label>
                <input type="radio" name="ag-tipo" checked={tipo === 'diario'} onChange={() => setTipo('diario')} /> Diariamente
              </label>
              <label className="ag-off">
                <input type="radio" name="ag-tipo" disabled /> Semanalmente
              </label>
              <label className="ag-off">
                <input type="radio" name="ag-tipo" disabled /> Mensalmente
              </label>
            </div>
            <div>
              <div className="ag-linha">
                <label>
                  Iniciar:
                  <input value={data} onChange={(e) => setData(e.target.value)} size={10} aria-invalid={!dataOk} aria-label="Data de início" />
                </label>
                <input value={hora} onChange={(e) => setHora(e.target.value)} size={5} aria-invalid={!horaOk} aria-label="Hora de início" />
              </div>
              {tipo === 'diario' && <p className="ag-mudo">Repetir a cada: 1 dias</p>}
            </div>
          </div>
        </fieldset>
        <fieldset>
          <legend>Configurações avançadas</legend>
          <div className="ag-linha">
            <label>
              <input type="checkbox" checked={repete} onChange={(e) => setRepete(e.target.checked)} /> Repetir a tarefa a cada:
            </label>
            <select value={min} disabled={!repete} onChange={(e) => setMin(Number(e.target.value))} aria-label="Intervalo de repetição">
              {REPETICOES.map((m) => (
                <option key={m} value={m}>
                  {rotuloMinutos(m)}
                </option>
              ))}
            </select>
            <span className={repete ? undefined : 'ag-off'}>por um período de: Indefinidamente</span>
          </div>
          <label className="ag-linha">
            <input type="checkbox" checked readOnly /> Habilitado
          </label>
        </fieldset>
        {!horaOk && <p className="ag-erro">Hora inválida: use HH:MM (ex.: 23:00).</p>}
        <div className="ag-botoes">
          <button type="submit" className="ag-btn prim" disabled={!horaOk || !dataOk}>
            OK
          </button>
          <button type="button" className="ag-btn" onClick={fechar}>
            Cancelar
          </button>
        </div>
      </form>
    </div>
  );
}

function Configuracoes({ t, aplicar }: { t: TarefaAgendada; aplicar: (r: RegraInstancia) => void }) {
  const [regra, setRegra] = useState<RegraInstancia>(t.regra);
  return (
    <div className="ag-cfg">
      <label className="ag-linha">
        <input type="checkbox" checked readOnly /> Permitir que a tarefa seja executada por demanda
      </label>
      <label className="ag-linha">
        <input type="checkbox" checked readOnly /> Parar a tarefa se ela for executada por mais de: 3 dias
      </label>
      <label className="ag-linha">
        <input type="checkbox" checked readOnly /> Se a tarefa em execução não terminar quando solicitado, forçar sua parada
      </label>
      <label className="ag-regra">
        Se a tarefa já estiver em execução, aplicar a seguinte regra:
        <select value={regra} onChange={(e) => setRegra(e.target.value as RegraInstancia)}>
          {(Object.keys(NOME_REGRA) as RegraInstancia[]).map((r) => (
            <option key={r} value={r}>
              {NOME_REGRA[r]}
            </option>
          ))}
        </select>
      </label>
      <div className="ag-botoes">
        <button type="button" className="ag-btn prim" disabled={regra === t.regra} onClick={() => aplicar(regra)}>
          Aplicar
        </button>
      </div>
    </div>
  );
}

export function TelaAgendador({ rede, d, agir }: PropsTela) {
  const de = d.servidor?.desempenho;
  const [pasta, setPasta] = useState('\\ERP\\');
  const [sel, setSel] = useState<string | null>(null);
  const [aba, setAba] = useState<AbaTarefa>('geral');
  const [editando, setEditando] = useState(false);
  if (!de) return null;
  const pastas = pastasDe(de);
  const lista = de.tarefas.filter((t) => t.pasta === pasta);
  const t = de.tarefas.find((x) => caminhoDe(x) === sel);
  const estado = (x: TarefaAgendada) => (!x.habilitada ? 'Desabilitado' : instancias(de, caminhoDe(x)).length ? 'Em execução' : 'Pronto');
  const tipoGatilho = (x: TarefaAgendada) => (x.gatilho.tipo === 'diario' ? 'Diariamente' : 'Uma vez');

  return (
    <div className="ag" aria-label="Agendador de Tarefas">
      <div className="ag-titulo">
        <span className="ag-logo" aria-hidden="true" />
        Agendador de Tarefas
        <span className="ag-host">{d.nome}</span>
      </div>
      <div className="ag-menu" aria-hidden="true">
        <span>Arquivo</span>
        <span>Ação</span>
        <span>Exibir</span>
        <span>Ajuda</span>
      </div>
      <div className="ag-corpo">
        <nav className="ag-arvore" aria-label="Pastas">
          <p className="ag-raiz">Agendador de Tarefas (Local)</p>
          <ul>
            {pastas.map((p) => (
              <li key={p} style={{ paddingLeft: `${0.6 + nivel(p) * 0.9}rem` }}>
                <button
                  type="button"
                  className={pasta === p ? 'ativa' : undefined}
                  onClick={() => {
                    setPasta(p);
                    setSel(null);
                  }}
                >
                  <span className="ag-pasta" aria-hidden="true" />
                  {nomePasta(p)}
                </button>
              </li>
            ))}
          </ul>
        </nav>
        <div className="ag-meio">
          <div className="ag-rolagem">
            <table className="ag-tabela">
              <thead>
                <tr>
                  <th scope="col">Nome</th>
                  <th scope="col">Status</th>
                  <th scope="col">Disparadores</th>
                  <th scope="col">Próxima Execução</th>
                  <th scope="col">Última Execução</th>
                  <th scope="col">Resultado da Última Execução</th>
                  <th scope="col">Autor</th>
                </tr>
              </thead>
              <tbody>
                {lista.map((x) => (
                  <tr
                    key={x.nome}
                    className={sel === caminhoDe(x) ? 'sel' : undefined}
                    aria-selected={sel === caminhoDe(x)}
                    onClick={() => {
                      setSel(caminhoDe(x));
                      setEditando(false);
                    }}
                  >
                    <td>{x.nome}</td>
                    <td className={estado(x) === 'Em execução' ? 'ag-rodando' : undefined}>{estado(x)}</td>
                    <td>{descreverGatilho(x.gatilho)}</td>
                    <td>{proximaExecucao(de, x)}</td>
                    <td>{x.ultima !== undefined ? carimbo(de, x.ultima) : 'Nunca'}</td>
                    <td>{RESULTADO[x.resultado] ?? x.resultado}</td>
                    <td>{x.autor}</td>
                  </tr>
                ))}
                {!lista.length && (
                  <tr>
                    <td colSpan={7} className="ag-mudo">
                      Nenhuma tarefa nesta pasta.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
          {t ? (
            <div className="ag-detalhe">
              <div className="ag-abas" role="tablist" aria-label="Propriedades da tarefa">
                {ABAS.map(([a, nome]) => (
                  <button key={a} type="button" role="tab" aria-selected={aba === a} className={aba === a ? 'ativa' : undefined} onClick={() => setAba(a)}>
                    {nome}
                  </button>
                ))}
              </div>
              <div className="ag-aba">
                {aba === 'geral' && (
                  <dl className="ag-geral">
                    <dt>Nome:</dt>
                    <dd>{t.nome}</dd>
                    <dt>Local:</dt>
                    <dd>{t.pasta.length > 1 ? t.pasta.slice(0, -1) : t.pasta}</dd>
                    <dt>Autor:</dt>
                    <dd>{t.autor}</dd>
                    <dt>Descrição:</dt>
                    <dd>{t.descricao}</dd>
                    <dt>Conta de usuário:</dt>
                    <dd>{t.usuario} · Executar estando o usuário conectado ou não</dd>
                  </dl>
                )}
                {aba === 'disparadores' && (
                  <>
                    <table className="ag-tabela">
                      <thead>
                        <tr>
                          <th scope="col">Disparador</th>
                          <th scope="col">Detalhes</th>
                          <th scope="col">Status</th>
                        </tr>
                      </thead>
                      <tbody>
                        <tr className="sel">
                          <td>{tipoGatilho(t)}</td>
                          <td className={t.gatilho.repetirMin ? 'ag-alerta' : undefined}>{descreverGatilho(t.gatilho)}</td>
                          <td>Habilitado</td>
                        </tr>
                      </tbody>
                    </table>
                    <div className="ag-botoes">
                      <button type="button" className="ag-btn" onClick={() => setEditando(true)}>
                        Editar...
                      </button>
                    </div>
                  </>
                )}
                {aba === 'acoes' && (
                  <table className="ag-tabela">
                    <thead>
                      <tr>
                        <th scope="col">Ação</th>
                        <th scope="col">Detalhes</th>
                      </tr>
                    </thead>
                    <tbody>
                      <tr>
                        <td>Iniciar um programa</td>
                        <td className="ag-mono">
                          {t.programa} {t.argumentos}
                        </td>
                      </tr>
                    </tbody>
                  </table>
                )}
                {aba === 'config' && <Configuracoes key={`${caminhoDe(t)}-${t.regra}`} t={t} aplicar={(r) => agir(mudarRegra(rede, d.id, caminhoDe(t), r))} />}
                {aba === 'historico' && (
                  <table className="ag-tabela">
                    <thead>
                      <tr>
                        <th scope="col">Nível</th>
                        <th scope="col">Data e Hora</th>
                        <th scope="col">ID do Evento</th>
                        <th scope="col">Categoria da Tarefa</th>
                      </tr>
                    </thead>
                    <tbody>
                      {t.historico.map((h, i) => (
                        <tr key={i}>
                          <td>Informações</td>
                          <td>{carimbo(de, h.hora)}</td>
                          <td>{h.id}</td>
                          <td>{h.texto}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </div>
            </div>
          ) : (
            <p className="ag-dica">Selecione uma tarefa para ver as propriedades.</p>
          )}
          {editando && t && (
            <EditarDisparador
              g={t.gatilho}
              fechar={() => setEditando(false)}
              salvar={(g) => {
                agir(mudarGatilho(rede, d.id, caminhoDe(t), g));
                setEditando(false);
              }}
            />
          )}
        </div>
        <aside className="ag-acoes" aria-label="Ações">
          <p className="ag-acoes-titulo">Ações</p>
          <p className="ag-acoes-sub">{nomePasta(pasta)}</p>
          <ul>
            <li className="ag-off">Criar Tarefa Básica...</li>
            <li className="ag-off">Criar Tarefa...</li>
            <li className="ag-off">Importar Tarefa...</li>
          </ul>
          {t && (
            <>
              <p className="ag-acoes-sub">Item Selecionado</p>
              <ul>
                <li>
                  <button type="button" onClick={() => agir(executarTarefa(rede, d.id, caminhoDe(t)))} disabled={!t.habilitada}>
                    ▶ Executar
                  </button>
                </li>
                <li>
                  <button type="button" onClick={() => agir(pararTarefa(rede, d.id, caminhoDe(t)))} disabled={!instancias(de, caminhoDe(t)).length}>
                    ■ Finalizar
                  </button>
                </li>
                <li>
                  <button type="button" onClick={() => agir(habilitarTarefa(rede, d.id, caminhoDe(t), !t.habilitada))}>
                    {t.habilitada ? '⊘ Desabilitar' : '✓ Habilitar'}
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => {
                      setAba('disparadores');
                      setEditando(true);
                    }}
                  >
                    ⚙ Propriedades
                  </button>
                </li>
              </ul>
            </>
          )}
        </aside>
      </div>
      <div className="ag-rodape">
        {t && instancias(de, caminhoDe(t)).length > 0 ? `${t.nome}: ${instancias(de, caminhoDe(t)).length} instância(s) em execução` : `Relógio do servidor: ${carimbo(de)}`}
      </div>
    </div>
  );
}
