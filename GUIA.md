# Guia de utilização

A aplicação mostra, por obra, quanto custou e quanto foi cobrado ao cliente, e daí o **lucro e a margem**. Os valores são sempre **sem IVA**.

## Entrar
1. Email e palavra-passe.
2. Código de 6 dígitos da aplicação autenticadora (Google Authenticator, Microsoft Authenticator ou outra).

Na primeira entrada é pedido para ler um QR code com essa aplicação.
Se tiver mais de um autenticador, escolha na lista qual vai usar.
**Perdeu o telemóvel?** Use o autenticador de reserva (ver *Conta*). Sem reserva: README, secção *Primeiro acesso*.

## Conta
Em **Definições → Conta** (ou clicando no email, no fundo do menu):

- **Entrada anterior**: data, dispositivo e IP da última vez que entrou noutra sessão. Se não reconhecer, altere a palavra-passe.
- **Palavra-passe**: pede a atual. A nova tem pelo menos 12 caracteres e é recusada se aparecer em fugas de dados públicas (verificação anónima: a palavra-passe nunca sai do servidor). Ao alterar, todas as outras sessões são terminadas.
- **Autenticadores (2FA)**: **adicione um de reserva** (outro telemóvel, um tablet ou um gestor de palavras-passe). Assim, se perder o telemóvel, continua a entrar. Adicionar ou remover pede a palavra-passe atual; o último nunca pode ser removido. Se remover o autenticador com que entrou nesta sessão, é pedido o código de um dos que ficaram.
- **Sessões ativas**: onde há sessão iniciada (dispositivo, IP, última atividade). *Terminar* corta o acesso desse dispositivo de imediato; *Terminar todas as outras* deixa só a atual. Uma sessão marcada **Sem 2FA concluído** quer dizer que alguém acertou na palavra-passe mas não tinha o código: se não foi o próprio, altere já a palavra-passe.
- **Registo de segurança**: entradas, códigos errados, mudanças de palavra-passe, autenticadores e sessões terminadas. Não pode ser alterado nem apagado.
- **Mudar o email**: no painel do Supabase (Authentication → Users), de propósito fora da aplicação.

Em todos os campos de palavra-passe, o botão do **olho** mostra ou esconde o que se escreveu.

## Utilizadores (convites)
Em **Definições → Utilizadores**. Contas novas só por convite; todas têm o mesmo acesso e exigem 2FA.

1. **Convidar pessoa**: nome e email → **Criar convite**. Aparece um link (só desta vez): **Copiar link** ou
   **Enviar por WhatsApp**. O link vale **7 dias** e só pode ser usado **uma vez**.
2. A pessoa abre o link, escolhe a palavra-passe e configura o 2FA no telemóvel. Fica logo com acesso.
3. Se o link se perder ou expirar, crie outro convite para o mesmo email: o anterior deixa de funcionar.
   Em **Convites em aberto** pode também **Cancelar** um convite.

- **Retirar acesso** (ex.: alguém que saiu): a pessoa é posta fora de imediato, em todos os dispositivos.
  A conta passa para **Sem acesso**, de onde pode **Repor acesso** mais tarde. Não pode retirar o seu próprio acesso.
- Criar contas no painel do Supabase deixa de ser possível (o registo exige convite). Para criar uma conta, use sempre o convite.
- Estas ações ficam no **Registo de segurança** de quem as fez.

## Ordem de trabalho

### 1. Dados base (uma vez, e depois quando surgirem novos)
| Menu | O que guardar |
|---|---|
| **Fornecedores** | Quem vende o material e os subempreiteiros. Cada um tem um **Código fornecedor** numérico e único, atribuído automaticamente (o maior existente + 1) e que não se altera. O NIF também não se pode repetir. |
| **Clientes** | Para quem é a obra. |
| **Funcionários** | Quem trabalha nas obras, com o **custo por hora** (o que custa à empresa) e o **preço por hora** (o que se cobra ao cliente). |
| **Famílias** | Opcional. Grupos de artigos (ex.: Iluminação, Cabos), úteis para filtrar a lista. A família de um artigo escolhe-se ao editá-lo. |
| **Artigos** | Cada produto: descrição, **fornecedor**, **código fornecedor** (o código que esse fornecedor usa), unidade, IVA, **preço de tabela** (sugerido como preço de venda) e **preço de compra**. O **código do produto** gera-se ao criar: `<nº do fornecedor>-<código fornecedor>` (ex.: `50-efap16A`); sem código do fornecedor fica automático (`ART-0001`, …). **Depois de criado não muda**, mesmo que se troque o fornecedor. O mesmo artigo pode ser comprado a outros fornecedores: em *Referências dos fornecedores* guarda-se o código de cada um. |

#### Importar do TOC Online (Excel)
Em **Definições › Importar Excel** (ou no botão *Importar Excel* das listas de Clientes, Fornecedores e Artigos)
carregam-se as listas exportadas do TOC Online em `.xlsx`:

1. Escolha o que vai importar (Clientes, Fornecedores ou Artigos) e o ficheiro. Clique **Analisar ficheiro**.
2. A app mostra quantos são **novos**, quantos vão ser **atualizados**, quantos já estão **iguais** e
   quais as linhas com **erros** (ficam de fora) ou **avisos** (o campo é ignorado), com o nº da linha no Excel.
   Nesta fase **nada é gravado**.
3. Clique **Importar**. Grava tudo de uma vez: se algo falhar, nada fica gravado.

Regras:
- Clientes e fornecedores já existentes são reconhecidos pelo **NIF** (ou pelo nome, se não tiverem NIF);
  artigos pelo **código**. Os campos vazios no ficheiro **não apagam** o que já existe.
- NIF `999999990` (consumidor final) fica sem NIF; o prefixo `PT` é retirado. NIF inválido = erro na linha.
- "Ativo? = Não" importa o registo como **arquivado**. Telefone: o fixo; se não houver, o telemóvel.
  Notas: as *Observações internas*.
- **Modelos**: na página há um link para descarregar o **modelo Excel** de cada tipo, com as colunas certas
  e a explicação de cada uma (folha *Resumo*). Útil para preparar tabelas próprias (ex.: fornecedores).
- Artigos com fornecedor: preencha **Fornecedor** (nº de fornecedor, NIF ou nome exato; o fornecedor tem de
  existir — importe primeiro os fornecedores) e **Código fornecedor**. O código do produto fica
  `<nº fornecedor>-<código fornecedor>` (ex.: `50-efap16A`) e o fornecedor fica como principal.
  Não é preciso acrescentar o prefixo à mão. Um artigo que já exista (pelo código do fornecedor, pelo código
  do produto ou pelo *Código* do ficheiro) mantém o código; se já tiver outro fornecedor principal, o código
  fica nas *Referências dos fornecedores*.
- Artigos sem fornecedor: usa-se a coluna *Código* (ex.: o código do TOC). Taxa de IVA Normal/Intermédia/Reduzida/Isenta = 23/13/6/0 %. Se os preços incluírem IVA,
  é retirado. Unidade desconhecida fica `un` (com aviso). As **famílias** que não existam são criadas.
  O preço de compra de um artigo que já existe só é preenchido se estiver vazio (normalmente vem das compras).
- Fornecedores novos recebem o número seguinte; se o ficheiro tiver uma coluna *Código* com um número
  livre, usa esse.
- Até 5000 linhas e 3,5 MB por ficheiro.

### 2. Criar a obra
**Obras → Nova obra.** O código é automático, com o ano da data de início (`2026-001`, `2026-002`…) e não se altera.

O estado da obra pode ser **Orçamento**, **Em curso**, **Concluída** ou **Cancelada**. O **Início** mostra as obras em orçamento e em curso.

O **concelho** é obrigatório (por agora, os 24 concelhos do distrito de Viseu): é o que coloca a obra no mapa do Início e permite filtrar a lista de **Obras** por concelho. A *localidade* continua livre (ex.: Guardão, que fica no concelho de Tondela).

### 2a. Orçamento e extras
Cada obra começa com uma parte, o **Orçamento**. Trabalho fora do orçamento (ex.: *instalação de AC*, uma ligação pedida em obra) regista-se como **extra**: na obra, quadro **Orçamento e extras → + Novo extra**.
- **Nome** e **cobrado ao cliente: Sim/Não**. Um extra **não cobrado** (oferta) conta no custo e no lucro da obra, mas a venda fica a 0. O quadro mostra quanto valeria (*0 € (valeria …)*).
- **Valor orçamentado** e **horas previstas** (opcionais, também no Orçamento): para comparar com o real. As horas acima do previsto aparecem a vermelho.
- Depois de criar extras, escolhe-se a parte de cada material e custo (por omissão, o Orçamento):
  - **na compra**: coluna **Parte** de cada linha (e **Parte (por omissão)** ao lado do destino, para a compra toda);
  - **no armazém**: campo **Parte da obra** ao atribuir a uma obra;
  - **na obra**: coluna **Parte** do material (guardar com **Guardar preços e partes**) e campo **Parte da obra** nos custos e no **Registar horas**.
- O quadro mostra, por parte, o custo, a venda, o lucro e as horas. No relatório interno há a secção *Orçamento e extras*.
- Na **Discriminação para o cliente** cada parte aparece em separado. Os extras não cobrados aparecem **ao custo**, assinalados como não cobrados, e **não entram no total a pagar**: assim o cliente vê o que foi oferecido.
- Um extra só se apaga sem material nem custos (passe-os antes para outra parte). O Orçamento não se apaga nem muda de nome.

### 3. Registar compras
**Compras → Nova compra**, com os dados da fatura ou guia:
- Fornecedor, data e nº do documento.
- Uma linha por artigo: quantidade, custo unitário e desconto, se houver.
- Se a obra tiver extras, cada linha escolhe a **Parte** (Orçamento ou um extra).
- Cada linha vai para uma **obra** ou para o **Armazém (stock)**. Por omissão é o destino escolhido no topo, mas uma compra pode dividir-se.
- O custo vem preenchido com o **preço de compra** do artigo e o preço de venda com o **preço de tabela**; ambos podem ser alterados.

O **preço de compra** do artigo atualiza-se sozinho com a compra mais recente (pode também ser alterado à mão). Compras antigas lançadas depois não o mudam.

### 3a. Armazém
Menu **Armazém**: o que está em stock, por artigo, com quantidade, custo médio e valor.
- **Atribuir** (ou, na obra, **Material do armazém**): escolher a obra, a quantidade e o preço de venda. O material entra na obra **ao custo a que foi comprado; sai primeiro o mais antigo**. Se não houver quantidade suficiente, nada sai.
- **Outra saída**: partido, uso interno, acerto de contagem… (com motivo). Não conta em nenhuma obra.
- **Devolver ao fornecedor**: ver *6a. Devoluções ao fornecedor*.
- **Últimos movimentos**: cada saída pode ser **anulada** (o material volta ao stock).
- O material em armazém não tem preço de venda: define-se ao atribuí-lo a uma obra.

### 4. Definir os preços de venda
Na página da obra, tabela **Material**: preencher a coluna **Venda un.** e carregar em **Guardar preços de venda** (guarda tudo de uma vez; com extras, o botão chama-se **Guardar preços e partes**).
- **Filtrar por fornecedor:** as caixas **Fornecedores** por cima da tabela mostram só o material dos fornecedores escolhidos (a caixa **Todos** fica a meio quando só alguns estão escolhidos). Com um filtro ativo aparece o total das linhas visíveis e a **Lista de material** (PDF/Excel) só desses fornecedores.
- As linhas **a amarelo** ainda não têm preço. Enquanto existirem, o lucro da obra está incompleto.

### Preço de tabela e revisão
Cada artigo guarda um **preço de tabela** (preço de venda, sem IVA). Ao registar uma compra ou atribuir material do armazém, esse preço é sugerido automaticamente.
- **Mudar o preço de tabela nunca altera vendas já registadas.** Cada linha de material guarda o preço com que foi vendida.
- **Artigos → Preços a rever** (o número também aparece no Início) lista os artigos que precisam de atenção:
  - **Abaixo do custo**: o preço é inferior ao último custo de compra;
  - **Custo subiu**: comprou-se mais caro desde a última revisão. Aparece o preço que mantém a mesma margem;
  - **Revisão antiga**: o preço não é revisto há mais do que o intervalo escolhido nessa página (6 meses por omissão);
  - **Sem preço**.
- Em cada linha: **Guardar** um preço novo, ou **Manter** o atual (o aviso volta no fim do próximo intervalo).

### 5. Mão de obra, deslocações e subempreitadas
Na página da obra, quadro **Mão de obra, deslocações e outros → + Adicionar**: escolher o tipo, a quantidade (ex.: horas ou km), o custo e o preço cobrado ao cliente. Na **mão de obra**, ao escolher o **funcionário** a descrição, a unidade (hora) e os valores por hora dele são preenchidos automaticamente; ficam guardados no lançamento, por isso mudar mais tarde os valores do funcionário não altera obras passadas.

#### Registar horas do dia e consultar por funcionário
- **Mão de obra → Registar horas** (ou, na obra, **Registar horas do dia**): escolhe-se o dia e uma linha por funcionário com a obra, a parte (Orçamento ou extra) e as horas. **+ Todos os funcionários** acrescenta uma linha para cada um. Grava tudo de uma vez (se uma linha tiver erro, nada é gravado). O custo e o preço por hora vêm da ficha do funcionário, que tem de ter o **custo por hora** preenchido. Por baixo vê-se o que já está registado nesse dia.
- **Mão de obra** (menu): escolhe-se o **mês** (e, se quiser, um funcionário ou uma obra). Mostra uma grelha **funcionário × dia** com as horas, os totais por funcionário e por obra e todos os lançamentos (com *Editar*). Lançamentos em dias contam 8 h por dia.
- O quadro **A verificar** assinala os **dias úteis (seg. a sex.) já passados sem horas** de cada funcionário ativo e os dias com **mais de 10 h**. Os feriados, férias e faltas não são conhecidos pela aplicação: confirme caso a caso.
- **Exportar PDF / Excel** com o resumo, a grelha, os totais por obra e os lançamentos (também em **Relatórios → Mão de obra**).

### 6. Sobras (informação interna)
Quando sobra material, em **Material → Sobra** escolhe-se o destino:
- **Passa para outra obra**: o material entra na outra obra com o custo original;
- **Volta ao armazém**: entra no stock com o custo original e pode depois ser atribuído a outra obra;
- **Outra saída**: uso interno, venda avulsa, perda… Pode indicar o valor recuperado.

A sobra sai do custo desta obra. **Nunca aparece no relatório para o cliente.**

### 6a. Devoluções ao fornecedor (nota de crédito)
Material que foi para uma obra (ou para o armazém) e voltou ao fornecedor:
- **Na obra:** tabela **Material**, link **Devolver** na linha. O fornecedor é o da compra dessa linha.
- **No armazém:** página do artigo → **Saída do armazém → Devolver ao fornecedor**. Só sai o stock comprado a esse fornecedor (primeiro o mais antigo).
- Indica-se a quantidade, o **nº da nota de crédito** e o **valor creditado por unidade** (por omissão, o custo da compra; mude-o se o fornecedor creditar outro valor).
- A quantidade devolvida **deixa de contar no custo e na venda da obra**. No fundo da obra (quadro *Sobras e devoluções*) aparece o custo devolvido e o valor creditado.
- Se a nota de crédito ainda não chegou, deixe o nº vazio: fica **Por receber**. O menu **Devoluções** mostra todas, com o filtro *Nota de crédito por receber*; abra a devolução para preencher o nº e o valor quando chegar.
- Para corrigir a quantidade: **Anular** a devolução e registá-la de novo.
- A página da compra mostra as devoluções dessa compra, e o relatório **Compras** mostra as notas de crédito do período e o **total líquido** (comprado − creditado).

### 7. Ver o resultado
No topo da obra: **custo, venda, lucro e margem**. A lista de **Obras** mostra o mesmo para todas.

O **Início** junta tudo:
- **Mapa do distrito de Viseu**: cada concelho fica mais escuro quanto mais obras tem. Os botões em cima escolhem o que se conta (em curso, orçamentos, concluídas nos últimos 12 meses ou todas). Clicar num concelho abre a lista de obras desse concelho.
- **Margens**: as 3 melhores e as 3 piores obras (em curso e concluídas há menos de 12 meses).
- **Obras concluídas por mês**: venda e custo dos últimos 12 meses, pela data de fim da obra (passe o rato sobre um mês para ver os valores; *Ver em tabela* mostra os números).
- **Compras do mês**: total por fornecedor no mês corrente.

## Relatórios e exportação
Na página da obra, linha **Exportar**:
- **Relatório interno** (PDF ou Excel): custos, vendas, lucro e sobras. **Só para uso interno.**
- **Lista de material** (PDF ou Excel): todos os artigos aplicados na obra, somados (ex.: 25 tomadas, 300 m de fio), **só com quantidades**, sem preços. Serve para o cliente ou para a equipa.
- **Discriminação para o cliente** (PDF ou Excel): material e serviços com os preços de venda. **Não mostra custos, fornecedores, lucro nem sobras.** Não substitui a fatura.

No menu **Relatórios**:
- **Resultados por obra**: lucro e margem de várias obras, com filtros por datas, estado e cliente.
- **Compras**: compras por período, fornecedor e obra, com as notas de crédito (devoluções) do período e o total líquido.
- **Mão de obra**: horas por funcionário e por dia num mês (ver *Registar horas do dia e consultar por funcionário*).
- **Histórico de preços**: quanto custou um artigo em cada compra e a cada fornecedor. Também está no botão *Histórico de preços* de cada artigo.

## Corrigir e apagar
- **Compra com erro:** abrir a compra e editar o cabeçalho ou a linha. O custo nas obras atualiza-se, incluindo nas obras que receberam sobras dessa compra.
- **Arquivar** esconde fornecedores, clientes ou artigos que já não se usam, sem perder o histórico. **Eliminar** só é possível quando o registo não está a ser usado; caso contrário, arquive-o.
- Todas as alterações ficam registadas (quem, quando e o quê).

## Backup
Automático todos os domingos, cifrado. Detalhes e restauro: README, secção *Backup semanal*.
