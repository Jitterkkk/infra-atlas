import { cabo, celular4g, houve, internet, pc, roteador, roteadorPronto, semFio } from '../montar';
import { sgPermite } from '../rede';
import type { Contexto, Dispositivo, Laboratorio } from '../tipos';

/** IP público do escritório (a WAN do roteador, que faz o NAT). */
const IP_ESCRITORIO = '203.0.113.2';

const conta = (c: Contexto) => c.rede.dispositivos.find((d) => d.id === 'nuvem')!.nuvem!;

/** A VM do site: Ubuntu, sub-rede pública, IP público e par de chaves. */
function vmDoSite(c: Contexto): Dispositivo | undefined {
  const k = conta(c);
  return c.rede.dispositivos.find((d) => {
    const v = d.vm;
    if (!v || v.imagem !== 'ubuntu' || !v.ipPublico || !v.chave || !k.chaves.includes(v.chave)) return false;
    return !!k.vpc.subredes.find((s) => s.id === v.subrede)?.publica;
  });
}

function sshSoDoEscritorio(c: Contexto): boolean {
  const vm = vmDoSite(c);
  if (!vm) return false;
  const k = conta(c);
  const regras = k.grupos.filter((g) => vm.vm!.grupos.includes(g.id)).flatMap((g) => g.regras);
  const mundo = regras.some((x) => x.porta === 22 && x.origem.endsWith('/0'));
  return !mundo && sgPermite(c.rede, vm.id, IP_ESCRITORIO, { protocolo: 'tcp', porta: 22 });
}

export const servidorNaNuvem: Laboratorio = {
  id: 'servidor-na-nuvem',
  titulo: 'Subir um servidor Linux na nuvem',
  resumo: 'Console com MFA, VM na sub-rede pública, grupo de segurança com SSH só do escritório, acesso por chave e o site no ar.',
  nivel: 'intermediario',
  icone: 'nuvem',
  trilha: 'nuvem',
  ordem: 8,
  historia:
    'A loja vai lançar um site e o desenvolvedor pediu: **"preciso de um servidor Linux na nuvem com o nginx, e eu acesso por SSH"**.\n\nA conta da nuvem do cliente (`cliente-loja`) já existe e todo usuário tem MFA. Sua missão é criar a VM do jeito certo: só o site aberto para o mundo, SSH fechado para todo mundo menos o escritório, e entrada por chave, não por senha.',
  relacionados: ['computacao-em-nuvem', 'iam-e-mfa', 'acessar-console-nuvem', 'vpc', 'security-group', 'ssh', 'acessar-vm-na-nuvem', 'nat', 'linux-servidor'],
  rede: () => ({
    dispositivos: [
      pc('pc', 'PC-ANALISTA', [0, 0], { sessao: { usuario: 'ESCRITORIO\\analista', grupos: [] } }),
      { ...celular4g('cel', 'CEL-ANALISTA', [1, 1]), nota: 'app autenticador', autenticador: [{ conta: 'analista@cliente-loja', segredo: 0x5eed1 }] },
      roteador('rt', [1, 0], roteadorPronto('RT-ESCRITORIO')),
      internet([2, 0]),
      {
        id: 'nuvem',
        tipo: 'nuvem',
        nome: 'ATLAS CLOUD',
        pos: [3, 0],
        sistema: 'nuvem',
        ligado: true,
        mac: '02:00:5e:10:00:01',
        nuvem: {
          provedor: 'Atlas Cloud',
          console: 'console.nuvem.example',
          conta: 'cliente-loja',
          regiao: 'Brasil (São Paulo)',
          vpc: {
            id: 'vpc-0a1b2c3d',
            nome: 'vpc-loja',
            cidr: '10.0.0.0/16',
            subredes: [
              { id: 'subnet-0pub1', nome: 'publica-a', cidr: '10.0.1.0/24', publica: true },
              { id: 'subnet-0priv1', nome: 'privada-a', cidr: '10.0.2.0/24', publica: false },
            ],
          },
          grupos: [],
          chaves: [],
          usuarios: [
            { login: 'analista', nome: 'Você, analista de infraestrutura', mfa: true, admin: true },
            { login: 'joao.dev', nome: 'João, desenvolvedor da loja', mfa: false, admin: false },
          ],
          rootMfa: true,
          vagas: [
            [3, 1],
            [2, 1],
          ],
        },
      },
    ],
    cabos: [cabo('pc', 'rt', { portaB: 'ether2' }), cabo('rt', 'internet', { portaA: 'ether1' }), cabo('internet', 'nuvem'), semFio('cel', 'internet')],
  }),
  telas: {
    pc: ['navegador', 'terminal', 'rede'],
    cel: ['celular'],
    rt: ['winbox'],
    internet: ['provedor'],
    nuvem: ['vpc'],
  },
  missoes: [
    {
      id: 'login',
      titulo: 'Entre no console com MFA',
      texto: 'No navegador do **PC-ANALISTA**, abra `console.nuvem.example` e entre na conta `cliente-loja` com o **usuário do IAM** `analista`. O código MFA está no **CEL-ANALISTA**.',
      onde: 'pc',
      dicas: [
        'No laboratório qualquer senha serve. O que vale é o código MFA.',
        'Clique no celular no desenho: o app autenticador mostra o código, que muda a cada 30 segundos.',
        'Não entre como root: o root é o dono da conta e só serve para faturamento e emergência.',
      ],
      porque:
        'Cada pessoa entra com o **seu** usuário do [[iam-e-mfa]], e o MFA faz a senha sozinha não bastar: quem vazar a senha ainda precisa do seu celular. A conta root fica guardada.',
      feito: (c) => houve(c, (e) => e.tipo === 'nuvem-login' && !!e.ok && e.alvo === 'iam'),
    },
    {
      id: 'vm',
      titulo: 'Crie a VM do site',
      texto: 'Em **Máquinas virtuais**, crie uma VM **Ubuntu** chamada `vm-web01`, tipo `a1.micro`, na sub-rede **publica-a**, com IP público e um **par de chaves novo**.',
      onde: 'pc',
      dicas: [
        'O par de chaves se cria dentro do próprio assistente. O .pem vai para a pasta Downloads do PC.',
        'Sub-rede privada não tem rota para o internet gateway: o IP público não funcionaria.',
        'Por enquanto, deixe o firewall como o assistente sugerir. Você vai revisar na próxima missão.',
      ],
      porque:
        'A VM nasce dentro da [[vpc]], numa sub-rede. Ela é "pública" porque a tabela de rotas da sub-rede tem `0.0.0.0/0 → internet gateway`. O par de chaves substitui a senha: a nuvem guarda a metade pública e você fica com a privada.',
      feito: (c) => !!vmDoSite(c),
    },
    {
      id: 'sg',
      titulo: 'Feche o SSH para o mundo',
      texto: 'Em **Grupos de segurança**, deixe a porta **22** liberada **só para o IP público do escritório**. Nada de `0.0.0.0/0` no SSH.',
      onde: 'pc',
      dicas: [
        'Edite as regras de entrada e use a origem "Meu IP".',
        'Repare que o "Meu IP" não é o 192.168.1.20 do PC: o NAT do roteador troca pelo IP público do escritório, e é esse que chega na nuvem.',
        'Se colocar 192.168.1.20/32, o SSH não entra: esse IP nunca chega na internet.',
      ],
      porque:
        'Porta 22 aberta para `0.0.0.0/0` recebe tentativas de robôs em minutos, o dia inteiro. Com o [[security-group]] liberando só `203.0.113.2/32`, o pacote de qualquer outro IP é descartado antes de chegar na VM.',
      feito: sshSoDoEscritorio,
    },
    {
      id: 'ssh',
      titulo: 'Entre na VM por SSH',
      texto: 'No **PowerShell** do PC-ANALISTA, conecte com a chave que baixou: `ssh -i .\\Downloads\\<chave>.pem ubuntu@<IP público>`.',
      onde: 'pc',
      dicas: [
        'O comando pronto está na aba Conectar da VM, no console.',
        'Na primeira conexão ele pergunta se você confia no servidor: responda yes.',
        'Sem o -i, ou com outro usuário, dá "Permission denied (publickey)": estas VMs não aceitam senha.',
      ],
      porque:
        'O [[ssh]] confere duas coisas: a impressão digital do servidor (o "yes" da primeira vez fica gravado no known_hosts) e a sua chave privada. O usuário padrão depende da imagem: no Ubuntu é `ubuntu`.',
      feito: (c) => houve(c, (e) => e.tipo === 'ssh' && !!e.ok),
    },
    {
      id: 'nginx',
      titulo: 'Instale o servidor web',
      texto: 'Dentro da VM, atualize a lista de pacotes, instale o **nginx** e confira se ele está rodando.',
      onde: 'pc',
      dicas: ['sudo apt update e depois sudo apt install nginx.', 'systemctl status nginx mostra "active (running)" em verde.', 'curl localhost testa o site de dentro da própria VM.'],
      comando: 'sudo apt update\nsudo apt install nginx -y\nsystemctl status nginx',
      porque:
        'Sem o `sudo`, o apt recusa: instalar programa é coisa de administrador. Testar de dentro (`systemctl status`, `curl localhost`) separa os problemas: se funciona de dentro e não de fora, o problema é rede ou firewall, não o serviço.',
      feito: (c) => {
        const vm = vmDoSite(c);
        return !!vm?.vm!.pacotes.includes('nginx') && houve(c, (e) => (e.tipo === 'systemctl' && e.alvo === 'nginx' && !!e.ok) || (e.tipo === 'curl' && !!e.ok));
      },
    },
    {
      id: 'http',
      titulo: 'Abra o site pela internet',
      texto: 'Libere **HTTP (porta 80)** de qualquer lugar no grupo de segurança e abra `http://<IP público da VM>` no navegador do PC. Dica: teste antes de liberar.',
      onde: 'pc',
      dicas: [
        'Use o + do navegador para abrir outra guia e manter o console aberto.',
        'Antes de liberar, a página demora e dá ERR_CONNECTION_TIMED_OUT: o grupo de segurança descarta o pacote sem responder.',
        'Para um site, 0.0.0.0/0 é o certo: todo mundo precisa ver. Para o SSH, não.',
      ],
      porque:
        'Escutar na porta (o nginx) e estar liberado no firewall (o grupo de segurança) são duas coisas diferentes, e as duas precisam estar certas. Agora o pedido entra pelo IP público, o internet gateway traduz para o IP privado e o nginx responde.',
      feito: (c) => houve(c, (e) => e.tipo === 'navegar' && !!e.ok && e.texto === 'web-vm'),
    },
    {
      id: 'log',
      titulo: 'Veja quem tentou entrar',
      texto: 'Ainda no SSH, leia o log de autenticação da VM: `sudo tail /var/log/auth.log`.',
      onde: 'pc',
      dicas: ['Se você saiu da VM, conecte de novo com o mesmo comando ssh.'],
      comando: 'sudo tail /var/log/auth.log',
      porque:
        'Se o SSH ficou aberto para o mundo nem que por alguns minutos, o log mostra robôs testando usuários como admin e oracle. Com a regra só do escritório, aparece só você, vindo de `203.0.113.2`. É o tipo de coisa que se confere em toda VM nova.',
      feito: (c) => houve(c, (e) => e.tipo === 'authlog'),
    },
  ],
  conclusao:
    'Servidor no ar do jeito certo:\n\n- **IAM + MFA** para entrar no console, sem usar o root.\n- **VPC**: VM na sub-rede pública, que tem rota para o internet gateway.\n- **Grupo de segurança**: HTTP aberto para o mundo (é um site) e SSH só do IP público do escritório.\n- **SSH por chave**: o .pem é a sua "senha", guarde bem.\n\nO mesmo raciocínio vale para Windows na nuvem: troque SSH (22) por RDP (3389), e nunca deixe o RDP aberto para `0.0.0.0/0`.',
};
