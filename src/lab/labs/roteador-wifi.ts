import { achar, cabo, celular, fibra, houve, internetFibra, notebook, onu, portaNoRoteador, roteadorCasa, roteadorWeb, semFio } from '../montar';
import type { Contexto, Laboratorio } from '../tipos';

const web = (c: Contexto) => achar(c, 'rt').roteador!.web!;

export const roteadorWifi: Laboratorio = {
  id: 'roteador-wifi',
  titulo: 'Instalar um roteador Wi-Fi',
  resumo: 'Roteador novo na caixa e fibra com PPPoE: cabos na WAN e LAN, painel pelo navegador, senha, Wi-Fi seguro e celular conectado.',
  nivel: 'basico',
  icone: 'ap',
  trilha: 'roteadores',
  ordem: 3,
  historia:
    'Uma loja de roupas vai abrir. O provedor de fibra instalou a **ONU** e deixou a ficha de instalação (clique na **Internet** no desenho). Na mesa: um roteador Wi-Fi novo, ainda com as configurações de fábrica, o notebook do caixa e o celular da gerente. O pedido: **"quero internet no caixa e um Wi-Fi com senha decente para a equipe"**.',
  relacionados: ['roteador', 'wi-fi', 'dhcp', 'gateway', 'nat', 'configuracao-basica-roteador', 'diagnostico-sem-internet', 'rede-de-visitantes'],
  rede: () => ({
    dispositivos: [
      notebook('note', 'NOTE-CAIXA', [0, 0]),
      roteadorWeb('rt', [1, 0], roteadorCasa()),
      onu('onu', [2, 0]),
      internetFibra([3, 0], 'loja.centro@fibra'),
      celular('cel', 'CEL-GERENTE', [1, 1]),
    ],
    cabos: [cabo('note', 'rt', { conectado: false }), cabo('rt', 'onu', { conectado: false }), fibra('onu', 'internet'), semFio('cel', 'rt')],
  }),
  telas: {
    note: ['navegador', 'terminal', 'rede'],
    rt: ['traseira'],
    onu: ['painel'],
    cel: ['celular'],
    internet: ['provedor'],
  },
  missoes: [
    {
      id: 'cabos',
      titulo: 'Ligue os cabos na traseira',
      texto: 'Na traseira do **ROTEADOR-WIFI**, ligue o cabo da **ONU** na porta **WAN** (azul) e o do **notebook** numa porta **LAN** (amarela).',
      onde: 'rt',
      dicas: ['Clique no cabo na lista "Cabos chegando no roteador" e depois na porta.', 'WAN é o lado do provedor. LAN é o lado da empresa.'],
      porque:
        'A WAN é a única porta que fala com o provedor. As LAN são um switch de 4 portas dentro do roteador. Cabo do provedor numa porta LAN é um dos erros mais comuns em instalação: o LED de internet nunca acende.',
      feito: (c) => portaNoRoteador(c, 'rt-onu', 'rt') === 'WAN' && (portaNoRoteador(c, 'note-rt', 'rt') ?? '').startsWith('LAN'),
    },
    {
      id: 'gateway',
      titulo: 'Descubra o endereço do roteador',
      texto: 'No terminal do **NOTE-CAIXA**, rode `ipconfig`. O **Gateway Padrão** é o endereço do painel do roteador.',
      onde: 'note',
      dicas: ['Mude para a aba Terminal na janela do notebook.', 'O roteador já entregou um IP por DHCP assim que o cabo entrou na LAN.'],
      comando: 'ipconfig',
      porque:
        'Cada marca usa um IP de fábrica diferente (192.168.0.1, 192.168.1.1, 10.0.0.1...). Em vez de decorar, olhe o gateway no ipconfig: é sempre o roteador que entregou o IP para o computador.',
      feito: (c) => houve(c, (e) => e.tipo === 'ipconfig' && e.disp === 'note' && !!e.ok),
    },
    {
      id: 'admin',
      titulo: 'Abra o painel e crie a senha',
      texto: 'Na aba **Navegador** do notebook, digite `192.168.0.1`. No primeiro acesso, o roteador pede para criar a **senha de administrador**.',
      onde: 'note',
      dicas: ['Use 12 ou mais caracteres. Ela vai para o cofre de senhas, não num papel colado no roteador.', 'Se a página não abrir, confira o cabo do notebook (porta LAN) e o ipconfig.'],
      porque:
        'Roteador antigo vinha com admin/admin e muita gente nunca trocava. Hoje a maioria obriga a criar a senha no primeiro acesso. Quem entra no painel consegue trocar o DNS e desviar a navegação da empresa inteira.',
      feito: (c) => web(c).senhaAdmin,
    },
    {
      id: 'pppoe',
      titulo: 'Configure a internet (PPPoE)',
      texto: 'Na **Configuração rápida**, use **Detectar automaticamente** e preencha o usuário PPPoE da ficha de instalação (clique na **Internet** no desenho para ver).',
      onde: 'note',
      dicas: ['O usuário é loja.centro@fibra, exatamente assim.', 'A internet só é testada quando você clica em Salvar, no último passo.', 'Deu "Falha na autenticação"? Vá no menu Internet, corrija o usuário e salve.'],
      porque:
        'No PPPoE o roteador faz login no provedor, como você faz num site. Sem o login certo, a ONU fica toda verde e mesmo assim não tem internet: o problema é a autenticação, não a fibra. É a primeira coisa a conferir quando o LED Internet fica laranja.',
      feito: (c) => achar(c, 'rt').roteador!.pppoe?.status === 'conectado',
    },
    {
      id: 'wifi',
      titulo: 'Crie o Wi-Fi da loja',
      texto: 'Troque o nome de fábrica (`Atlas_...`) por um nome da loja e use senha com **12 ou mais caracteres**, com WPA2 ou WPA3. Dá para fazer na configuração rápida ou no menu **Wi-Fi**.',
      onde: 'note',
      dicas: ['Evite o nome da empresa com endereço ou telefone: o SSID é visto por todo mundo na rua.', 'O medidor embaixo da senha mostra a força.'],
      porque:
        'O nome de fábrica entrega a marca e o modelo do roteador, e com eles as falhas conhecidas. Senha curta cai em ataque de dicionário. WPA3 é o atual; o modo WPA2/WPA3 deixa os aparelhos antigos entrarem.',
      feito: (c) => {
        const w = web(c).wifi;
        return !w.ssid2g.startsWith('Atlas_') && w.senha.length >= 12 && ['wpa2', 'wpa2-wpa3', 'wpa3'].includes(w.seguranca);
      },
    },
    {
      id: 'navegar',
      titulo: 'Teste a internet no notebook',
      texto: 'No navegador do notebook, abra um site, por exemplo `exemplo.com.br`.',
      onde: 'note',
      dicas: ['Digite na barra de endereço e aperte Enter.', 'Veja a animação: primeiro o DNS, depois o pedido da página saindo pelo roteador e pela ONU.'],
      porque:
        'Abrir um site testa tudo de uma vez: DHCP, gateway, DNS, NAT e o login no provedor. Se falhar, siga o roteiro de [[diagnostico-sem-internet]] de baixo para cima.',
      feito: (c) => houve(c, (e) => e.tipo === 'navegar' && e.disp === 'note' && !!e.ok && e.texto === 'site'),
    },
    {
      id: 'celular',
      titulo: 'Conecte o celular da gerente',
      texto: 'Clique no **CEL-GERENTE**, escolha a rede que você criou e digite a senha do Wi-Fi.',
      onde: 'cel',
      dicas: ['As redes "Vizinho" e "PADARIA" são dos vizinhos: não são suas.', 'Errou a senha? O celular diz "Verifique a senha e tente novamente".'],
      porque:
        'O celular entrou no Wi-Fi e pediu IP ao mesmo DHCP do notebook. Para o roteador, o Wi-Fi é só mais uma porta da LAN, sem fio: todo mundo fica na mesma rede 192.168.0.0/24.',
      feito: (c) => {
        const cel = achar(c, 'cel');
        return !!cel.wifi && !!cel.ip?.ip && !cel.ip.apipa;
      },
    },
    {
      id: 'wps',
      titulo: 'Desligue o WPS',
      texto: 'No painel, menu **Wi-Fi**, desligue o **WPS** e clique em **Salvar**.',
      onde: 'note',
      dicas: ['O WPS fica no fim da página do Wi-Fi.'],
      porque:
        'O PIN do WPS tem só 8 dígitos e pode ser descoberto por força bruta. Com WPA2/WPA3 e uma senha forte, o WPS é a porta dos fundos que sobra. Desligar faz parte de qualquer instalação.',
      feito: (c) => !web(c).wifi.wps,
    },
  ],
  conclusao:
    'Roteador instalado do jeito certo: **cabo na WAN, senha do painel criada, PPPoE autenticado, Wi-Fi com nome próprio e senha forte, WPS desligado**. Anote na documentação do cliente o modelo, o IP do painel e o nome das redes (as senhas vão para o cofre). Se a loja receber clientes, o próximo passo é a [[rede-de-visitantes]].',
};
