import { useState, type FormEvent } from 'react';
import { alternarEnergia, configurarIP } from '../../lab/acoes';
import { mascaraDe, redeDe } from '../../lab/ip';
import { portasDoSwitch, PROVEDOR, provedorDaRede, temLink } from '../../lab/rede';
import type { Rede } from '../../lab/tipos';
import { nomeDe } from './Topologia';
import { validarIP, type PropsTela } from './TelasWindows';

/* ============ WinBox (só leitura) ============ */

type AbaWinbox = 'interfaces' | 'enderecos' | 'rotas' | 'dhcp' | 'nat' | 'dns';

export function TelaWinbox({ rede, d }: PropsTela) {
  const rt = d.roteador!;
  const [aba, setAba] = useState<AbaWinbox>('enderecos');
  const abas: [AbaWinbox, string][] = [
    ['interfaces', 'Interfaces'],
    ['enderecos', 'IP › Addresses'],
    ['rotas', 'IP › Routes'],
    ['dhcp', 'IP › DHCP Server'],
    ['nat', 'IP › Firewall › NAT'],
    ['dns', 'IP › DNS'],
  ];
  const vazio = (texto: string) => (
    <tr>
      <td colSpan={5} className="win-vazio">
        {texto}
      </td>
    </tr>
  );

  return (
    <div className="winbox">
      <div className="winbox-titulo">
        admin@{rt.identidade} (WinBox) · RouterOS 7.16
      </div>
      <div className="winbox-corpo">
        <nav className="winbox-menu" aria-label="Menu do WinBox">
          {abas.map(([id, rotulo]) => (
            <button key={id} type="button" className={aba === id ? 'ativa' : ''} onClick={() => setAba(id)}>
              {rotulo}
            </button>
          ))}
        </nav>
        <div className="winbox-tabela">
          <table>
            {aba === 'interfaces' && (
              <>
                <thead>
                  <tr>
                    <th />
                    <th>Name</th>
                    <th>Type</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {rt.interfaces.map((i) => {
                    const link = temLink(rede, d.id, i);
                    return (
                      <tr key={i}>
                        <td>{link ? 'R' : ''}</td>
                        <td>{i}</td>
                        <td>Ethernet</td>
                        <td>
                          <span className={`lab-bolinha ${link ? 'ok' : 'apagada'}`} /> {link ? 'link ok' : 'sem cabo'}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </>
            )}
            {aba === 'enderecos' && (
              <>
                <thead>
                  <tr>
                    <th />
                    <th>Address</th>
                    <th>Network</th>
                    <th>Interface</th>
                    <th>Comment</th>
                  </tr>
                </thead>
                <tbody>
                  {rt.enderecos.map((e, i) => (
                    <tr key={i}>
                      <td>{e.dinamico ? 'D' : ''}</td>
                      <td>
                        {e.ip}/{e.prefixo}
                      </td>
                      <td>{redeDe(e.ip, e.prefixo)}</td>
                      <td>{e.interface}</td>
                      <td>{e.comentario ?? ''}</td>
                    </tr>
                  ))}
                  {!rt.enderecos.length && vazio('Nenhum IP. Use /ip address add no terminal.')}
                </tbody>
              </>
            )}
            {aba === 'rotas' && (
              <>
                <thead>
                  <tr>
                    <th />
                    <th>Dst. Address</th>
                    <th>Gateway</th>
                  </tr>
                </thead>
                <tbody>
                  {rt.rotas.map((x, i) => (
                    <tr key={i}>
                      <td>{x.dinamica ? 'DAd' : 'As'}</td>
                      <td>{x.destino}</td>
                      <td>{x.gateway}</td>
                    </tr>
                  ))}
                  {rt.enderecos.map((e, i) => (
                    <tr key={`c${i}`} className="apagado">
                      <td>DAc</td>
                      <td>
                        {redeDe(e.ip, e.prefixo)}/{e.prefixo}
                      </td>
                      <td>{e.interface}</td>
                    </tr>
                  ))}
                  {!rt.rotas.length && vazio('Sem rota padrão: o roteador não sabe chegar na internet.')}
                </tbody>
              </>
            )}
            {aba === 'dhcp' && (
              <>
                <thead>
                  <tr>
                    <th>Servidor</th>
                    <th>Interface</th>
                    <th>Pool</th>
                    <th>Faixa</th>
                  </tr>
                </thead>
                <tbody>
                  {rt.dhcpServidores.map((s) => {
                    const pool = rt.pools.find((p) => p.nome === s.pool);
                    return (
                      <tr key={s.nome}>
                        <td>
                          {s.nome}
                          {s.desativado ? ' (desativado)' : ''}
                        </td>
                        <td>{s.interface}</td>
                        <td>{s.pool}</td>
                        <td>{pool ? `${pool.inicio} - ${pool.fim}` : '?'}</td>
                      </tr>
                    );
                  })}
                  {!rt.dhcpServidores.length && vazio('Nenhum servidor DHCP.')}
                </tbody>
                <thead>
                  <tr>
                    <th>Lease: IP</th>
                    <th>MAC</th>
                    <th>Host</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {rt.leases.map((l) => (
                    <tr key={l.mac}>
                      <td>{l.ip}</td>
                      <td>{l.mac.toUpperCase()}</td>
                      <td>{l.host}</td>
                      <td>bound</td>
                    </tr>
                  ))}
                  {!rt.leases.length && vazio('Ninguém pegou IP ainda.')}
                </tbody>
              </>
            )}
            {aba === 'nat' && (
              <>
                <thead>
                  <tr>
                    <th>#</th>
                    <th>Chain</th>
                    <th>Out. Interface</th>
                    <th>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {rt.nat.map((n, i) => (
                    <tr key={i}>
                      <td>{i}</td>
                      <td>{n.chain}</td>
                      <td>{n.outInterface ?? 'any'}</td>
                      <td>{n.acao}</td>
                    </tr>
                  ))}
                  {!rt.nat.length && vazio('Sem NAT: os PCs não conseguem sair para a internet.')}
                </tbody>
              </>
            )}
            {aba === 'dns' && (
              <tbody>
                <tr>
                  <th>Servers</th>
                  <td>{rt.dns.servidores.join(', ') || '(nenhum)'}</td>
                </tr>
                <tr>
                  <th>Allow Remote Requests</th>
                  <td>{rt.dns.remoto ? 'sim' : 'não'}</td>
                </tr>
              </tbody>
            )}
          </table>
          <p className="winbox-nota">Só para olhar: as mudanças se fazem pelo terminal, como no dia a dia por SSH.</p>
        </div>
      </div>
    </div>
  );
}

/* ============ Switch: portas e LEDs ============ */

export function TelaPortas({ rede, d }: PropsTela) {
  const portas = portasDoSwitch(rede, d.id);
  return (
    <div className="lab-switch-tela">
      <div className="lab-switch">
        <span className="lab-switch-marca">{d.nome} · switch 8 portas</span>
        <div className="lab-switch-portas">
          {portas.map((p) => {
            const outro = p.disp ? rede.dispositivos.find((x) => x.id === p.disp) : undefined;
            return (
              <div key={p.porta} className="lab-porta-switch">
                <span className={`lab-led-porta${p.link ? ' aceso' : ''}`} />
                <span className="lab-rj45" />
                <span className="lab-porta-num">{p.porta}</span>
                <span className="lab-porta-quem">{outro ? nomeDe(outro) : ''}</span>
              </div>
            );
          })}
        </div>
      </div>
      <p className="win-exemplo">
        LED verde = link (cabo ligado nos dois lados e equipamento ligado). O switch não tem IP nem DHCP: ele só entrega cada quadro para a porta certa, olhando o MAC.
      </p>
    </div>
  );
}

/* ============ Internet / provedor ============ */

export function TelaProvedor({ rede }: { rede: Rede }) {
  const prov = provedorDaRede(rede);
  if (prov.modo === 'pppoe') {
    return (
      <div className="contrato">
        <div className="contrato-topo">
          <strong>Ficha de instalação</strong>
          <span>Internet fibra óptica · {prov.plano ?? 'plano residencial'}</span>
        </div>
        <dl>
          <dt>Tipo de conexão</dt>
          <dd>PPPoE (o roteador faz login no provedor)</dd>
          <dt>Usuário PPPoE</dt>
          <dd>
            <code>{prov.usuario}</code>
          </dd>
          <dt>Senha PPPoE</dt>
          <dd>a do contrato · no laboratório, qualquer uma serve</dd>
          <dt>Equipamento</dt>
          <dd>ONU em modo bridge (o Wi-Fi e o NAT ficam no seu roteador)</dd>
          <dt>Suporte do provedor</dt>
          <dd>tenha o CPF/CNPJ do titular em mãos</dd>
        </dl>
        <p className="win-exemplo">
          O usuário tem que ser digitado igualzinho, com o @ e tudo. Um caractere errado e o provedor recusa o login (o LED Internet do roteador fica laranja).
        </p>
      </div>
    );
  }
  return (
    <div className="win-janela">
      <div className="win-titulo">Dados do link (enviados pelo provedor)</div>
      <div className="win-corpo">
        <table className="win-tabela lab-provedor">
          <tbody>
            <tr>
              <th>Tipo</th>
              <td>IP fixo, entregue na porta do modem/ONT</td>
            </tr>
            <tr>
              <th>Seu IP</th>
              <td>
                <code>
                  {PROVEDOR.ipCliente}/{PROVEDOR.prefixo}
                </code>{' '}
                (máscara {mascaraDe(PROVEDOR.prefixo)})
              </td>
            </tr>
            <tr>
              <th>Gateway</th>
              <td>
                <code>{PROVEDOR.gateway}</code>
              </td>
            </tr>
            <tr>
              <th>DNS</th>
              <td>
                <code>{PROVEDOR.dns.join(' e ')}</code>
              </td>
            </tr>
          </tbody>
        </table>
        <p className="win-exemplo">
          A internet aqui é simulada: 8.8.8.8 e 1.1.1.1 respondem, e qualquer nome de site vira um IP 198.51.100.x (faixa reservada para exemplos). Pacote com origem particular (192.168.x.x) sem NAT é descartado no caminho.
        </p>
      </div>
    </div>
  );
}

/* ============ Painel da impressora ============ */

export function PainelImpressora({ rede, d, agir }: PropsTela) {
  const [menu, setMenu] = useState(false);
  const [manual, setManual] = useState(d.ip?.modo === 'estatico');
  const [ip, setIp] = useState(d.ip?.modo === 'estatico' ? (d.ip.ip ?? '') : '');
  const [mascara, setMascara] = useState('255.255.255.0');
  const [gateway, setGateway] = useState(d.ip?.modo === 'estatico' ? (d.ip.gateway ?? '') : '');
  const [msg, setMsg] = useState<{ tipo: 'ok' | 'erro'; texto: string } | null>(null);
  const imp = d.impressora!;
  const link = temLink(rede, d.id);

  const aplicar = (e: FormEvent) => {
    e.preventDefault();
    if (!manual) {
      agir(configurarIP(rede, d.id, { modo: 'dhcp', dns: [] }));
      setMsg({ tipo: 'ok', texto: 'Configurada para pegar IP do DHCP.' });
      return;
    }
    const v = validarIP(ip.trim(), mascara.trim(), gateway.trim(), []);
    if (!v.cfg) return setMsg({ tipo: 'erro', texto: v.erro! });
    agir(configurarIP(rede, d.id, v.cfg));
    setMsg({ tipo: 'ok', texto: 'IP salvo na impressora.' });
    setMenu(false);
  };

  let tela: string[];
  if (!d.ligado) tela = [];
  else if (!link) tela = ['Sem cabo de rede', 'Verifique o cabo'];
  else if (!d.ip?.ip) tela = ['Obtendo IP...'];
  else tela = ['Pronta', `IP: ${d.ip.ip}`, d.ip.modo === 'dhcp' ? 'Modo: automático (DHCP)' : 'Modo: manual'];

  return (
    <div className="lab-impressora">
      <div className="lab-imp-corpo">
        <div className="lab-imp-topo">
          <span>{imp.modelo}</span>
          <span className="lab-imp-contador">{imp.paginas} página(s) impressa(s)</span>
        </div>
        <div className="lab-imp-painel">
          <div className={`lab-lcd${d.ligado ? ' ligado' : ''}`} aria-live="polite">
            {tela.map((t) => (
              <div key={t}>{t}</div>
            ))}
          </div>
          <div className="lab-imp-botoes">
            <button type="button" className={`lab-energia${d.ligado ? ' ligado' : ''}`} onClick={() => agir(alternarEnergia(rede, d.id))} aria-label={d.ligado ? 'Desligar a impressora' : 'Ligar a impressora'}>
              <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
                <path d="M12 3v8M6.3 7.3a8 8 0 1 0 11.4 0" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" />
              </svg>
            </button>
            <button type="button" className="botao" disabled={!d.ligado} onClick={() => setMenu(!menu)}>
              Menu › Rede › TCP/IP
            </button>
          </div>
        </div>
        <div className="lab-imp-saida">
          {imp.paginas > 0 && (
            <div key={imp.paginas} className="lab-folha">
              <strong>Página de teste</strong>
              <span>IP {d.ip?.ip}</span>
              <span>Porta 9100 OK</span>
            </div>
          )}
        </div>
      </div>
      {menu && d.ligado && (
        <form className="win-janela lab-imp-menu" onSubmit={aplicar}>
          <div className="win-titulo">Configuração TCP/IP da impressora</div>
          <div className="win-corpo">
            <label className="win-radio">
              <input type="radio" checked={!manual} onChange={() => setManual(false)} /> Automático (DHCP)
            </label>
            <label className="win-radio">
              <input type="radio" checked={manual} onChange={() => setManual(true)} /> Manual
            </label>
            <div className={`win-campos${manual ? '' : ' inativo'}`}>
              <label>
                Endereço IP: <input value={ip} onChange={(e) => setIp(e.target.value)} disabled={!manual} placeholder="192.168.1.50" />
              </label>
              <label>
                Máscara: <input value={mascara} onChange={(e) => setMascara(e.target.value)} disabled={!manual} />
              </label>
              <label>
                Gateway: <input value={gateway} onChange={(e) => setGateway(e.target.value)} disabled={!manual} placeholder="192.168.1.1" />
              </label>
            </div>
            <div className="win-botoes">
              <button type="submit" className="botao primario">
                Aplicar
              </button>
            </div>
          </div>
        </form>
      )}
      {msg && <p className={`win-msg ${msg.tipo}`}>{msg.texto}</p>}
    </div>
  );
}
