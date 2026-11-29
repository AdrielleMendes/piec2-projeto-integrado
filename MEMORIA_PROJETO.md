# Memória do projeto — NexGuard

> **AVISO OBRIGATÓRIO:** todas as modificações de código deste planejamento deverão ser feitas na branch `integração-final`.

## Próxima implementação combinada: fluxo real de reconhecimento facial

Executar nesta ordem:

1. Implementar login administrativo protegido no frontend, usando `/api/v1/auth/admin` e o token Bearer retornado pela API. Não expor nem armazenar `ADMIN_API_KEY` no frontend.
2. Criar a tela administrativa de cadastro de morador, com nome, e-mail opcional, PIN pessoal de 4 a 8 dígitos e confirmação, captura facial com pré-visualização/refação e consentimento biométrico.
3. Integrar o cadastro ao endpoint `POST /api/v1/people/enroll`, apresentando os retornos reais de sucesso, imagem inválida ou de baixa qualidade, ausência ou multiplicidade de rostos, duplicidade e falhas da API.
4. Depois, ligar o desbloqueio da Central ao cadastro real: substituir a escolha manual de aprovação/recusa da simulação pela chamada a `POST /api/v1/access/recognize`, enviando a captura e o PIN pessoal e respeitando `authorized`, `door_opened`, `decision` e `message` retornados pelo backend.
5. Descartar completamente a simulação atual: remover o PIN fixo `123456`, a seleção manual de aprovação/recusa, o modo sem câmera baseado em simulação e os resultados biométricos fictícios. A Central deverá utilizar somente o fluxo real integrado ao backend.
6. Para abertura física, tratar separadamente a configuração dos modelos ONNX, das chaves do dispositivo, da prova de vida e do relé. Não apresentar `authorized: true` como porta aberta quando `door_opened` for `false`.

Sequência resumida combinada com João: login administrativo → cadastro de morador → integração com o endpoint de cadastro → integração do desbloqueio real.

## Decisão de onboarding após a adesão

Fluxo combinado e atualizado por João:

1. O cliente confirma a adesão.
2. O frontend verifica se a Fechadura Inteligente NX-Lock (dispositivo de ID 5 no catálogo) está entre os produtos aderidos.
3. Se a fechadura estiver presente, antes de abrir a Central, o frontend consulta `GET /api/v1/auth/admin/status`.
4. No primeiro acesso, quando ainda não existe senha gravada no banco, apresentar um campo para criar a senha administrativa, com no mínimo 8 caracteres.
5. O frontend envia a nova senha a `POST /api/v1/auth/admin/setup`. O backend grava somente o hash protegido, impede novas criações e devolve imediatamente o token Bearer para liberar a Central.
6. Nos acessos seguintes, apresentar o login administrativo e validar a senha criada por `POST /api/v1/auth/admin`.
7. Se a fechadura não estiver na adesão, essa etapa não deverá ser apresentada por causa do reconhecimento facial.

Decisão atualizada por João: a orientação anterior de não criar um endpoint de setup foi substituída. A criação inicial pela interface foi implementada e testada. A senha antiga de `ADMIN_API_KEY` permanece como compatibilidade somente antes da primeira criação; depois disso, a senha gravada no banco passa a ser utilizada.


## Solução segura definida para liberar o cadastro de moradores

Não aceitar do frontend qualquer declaração como `autenticado: true`, `podeCadastrar: true` ou equivalente. O backend não deve liberar operações administrativas com base em uma simples confirmação enviada pelo cliente.

Fluxo a implementar:

1. O cliente informa a senha administrativa e aciona o botão de acesso.
2. O frontend chama o endpoint existente `POST /api/v1/auth/admin`.
3. O backend valida a senha configurada e, somente se estiver correta, devolve o token Bearer.
4. Somente após essa resposta o frontend libera visualmente a Central e o cadastro de moradores.
5. Nas requisições de cadastro e gestão, o frontend envia `Authorization: Bearer <token_recebido>`.
6. O backend continua protegendo os endpoints com `require_admin`; a liberação visual no frontend não substitui essa validação.
7. Não remover a autenticação nem liberar o cadastro apenas porque a adesão foi concluída no frontend.


## Ideia registrada: navegação para o cadastro de moradores

Na barra lateral da Central, apresentar uma nova opção clicável chamada **Fechadura inteligente**.

Condição obrigatória: a opção somente deverá aparecer quando a adesão incluir a Fechadura Inteligente NX-Lock (dispositivo de ID 5 e categoria `fechadura`). Se a fechadura não estiver na adesão, a opção deverá permanecer oculta.

Esta ideia está apenas registrada. Não alterar o código nem implementar essa navegação até João autorizar explicitamente o início da implementação.


### Detalhamento visual confirmado por João

A opção **Fechadura inteligente** deverá ficar na barra lateral imediatamente abaixo de **Dispositivos**, na sequência: Visão geral → Câmeras → Dispositivos → Fechadura inteligente. O ícone da opção deverá representar uma **porta**, acompanhando o estilo visual dos demais itens do menu. A condição de exibição permanece: somente quando a Fechadura Inteligente NX-Lock estiver presente na adesão.


### Ideia registrada: teclado da fechadura inteligente

Ao clicar na opção **Fechadura inteligente**, apresentar um teclado que simule visualmente uma fechadura inteligente física, usando a foto enviada por João como referência.

Elementos visuais definidos para a representação: corpo vertical preto, teclado numérico sensível ao toque na parte superior, iluminação azul, maçaneta horizontal e leitor biométrico circular próximo à base da maçaneta. A interface deverá remeter ao formato físico da fechadura, em vez de apresentar somente um formulário comum de PIN.

Decisão atualizada por João: o leitor biométrico permanecerá no design e será interativo. Ele representará a etapa final da entrada do PIN na fechadura e funcionará como ação de confirmação para avançar no fluxo de desbloqueio.

Fluxo confirmado:

1. O cliente cadastra previamente seu PIN pessoal.
2. Na representação da fechadura, digita o PIN usando o teclado numérico.
3. O sistema não verifica nem informa se o PIN está correto durante a digitação.
4. Após digitar, o cliente clica no leitor biométrico.
5. Somente nesse clique o PIN enviado é verificado como correto ou incorreto, permitindo que o fluxo avance ou apresente a recusa correspondente.

Não validar automaticamente a cada dígito e não adicionar outra ação de confirmação que substitua o clique no leitor biométrico. As consequências posteriores da validação deverão seguir o fluxo real de autenticação, sem apresentar destrancamento antes das validações necessárias.

Esta ideia também está apenas registrada; nenhuma alteração de código foi autorizada nesta etapa.


### Ideia registrada: acesso ao cadastro de moradores

Dentro da área **Fechadura inteligente**, haverá um botão para iniciar o cadastro de moradores.

Ao clicar nesse botão, a interface deverá apresentar os campos e controles necessários para o cadastro: nome, e-mail opcional, PIN pessoal de 4 a 8 dígitos com confirmação, captura facial com pré-visualização e possibilidade de refazer, além da confirmação do consentimento biométrico.

O envio utilizará o fluxo administrativo autenticado e o endpoint existente `POST /api/v1/people/enroll` quando a implementação for autorizada. Nenhuma alteração de código deve ser feita nesta etapa de planejamento.


### Decisão de interação corrigida: entrada do PIN pessoal

Há dois momentos distintos, que não devem ser confundidos:

1. **Cadastro do PIN:** quando o cliente cadastrar seu PIN pessoal, ele deverá digitá-lo no campo apresentado após clicar no botão de cadastro de moradores. Esse campo faz parte do formulário de cadastro e incluirá a confirmação do PIN.
2. **Uso do PIN para destrancar:** somente quando o cliente quiser destrancar a porta, ele deverá digitar o PIN pessoal já cadastrado no teclado numérico da representação da fechadura física.

Portanto, o teclado da representação física não será usado para criar o PIN durante o cadastro; ele será usado para informar o PIN no momento do desbloqueio.


## Fluxo final combinado para o desbloqueio real

1. O administrador passa pela autenticação segura já definida.
2. O morador é devidamente cadastrado, incluindo PIN pessoal, consentimento e captura facial para formação do seu modelo biométrico.
3. Na área Fechadura inteligente, o morador digita seu PIN no teclado da representação física.
4. O morador clica no leitor biométrico para confirmar a entrada.
5. O PIN é validado somente nesse momento. Se estiver incorreto, o fluxo não avança para a câmera.
6. Se o PIN estiver correto, a interface solicita acesso à câmera e inicia a etapa de reconhecimento facial.
7. Uma captura real é obtida e processada com os recursos necessários já previstos no projeto: validação da imagem, detecção facial YuNet, extração de características SFace e comparação com os modelos faciais ativos e autorizados.
8. Somente após a aprovação biométrica o acesso é autorizado. A abertura física depende também das validações e configurações de dispositivo, presença ao vivo e relé já registradas.
9. A interface deve distinguir `authorized` de `door_opened`; nunca informar que a porta abriu quando `door_opened` for `false`.
10. Não utilizar PIN fixo, resultado manual, captura fictícia ou qualquer outra parte da simulação descartada.

### Adaptação técnica necessária para respeitar essa ordem

O endpoint atual `POST /api/v1/access/recognize` recebe imagem e PIN na mesma chamada, processa o rosto e somente depois valida o PIN da pessoa reconhecida. Esse comportamento não corresponde à sequência desejada de confirmar o PIN antes de solicitar a câmera. Na implementação, o backend deverá ser adaptado para sustentar a validação prévia do PIN com segurança e, depois, a etapa facial.

Como o cadastro atual não impede dois moradores de escolherem o mesmo PIN, também será necessário resolver a identificação da pessoa na etapa prévia: garantir unicidade do PIN no contexto da residência ou definir outra identificação segura. Isso não deverá ser contornado por uma confirmação de validade enviada pelo frontend.

Todo esse fluxo está apenas registrado. Nenhuma alteração de código foi autorizada nesta etapa.


### Aviso e comando de exceção definidos por João

As duas adaptações técnicas abaixo continuam previstas para implementação:

- Adaptar o backend para confirmar o PIN antes de solicitar a câmera;
- Resolver a identificação segura na etapa prévia, pela unicidade do PIN na residência ou por outra identificação segura.

João poderá remover **APENAS essas duas adaptações técnicas** do planejamento caso considere necessário. Para isso, deverá enviar explicitamente o comando:

`REMOVER_ADAPTACOES_TECNICAS_DO_PIN`

Esse comando não autoriza remover o fluxo real, o reconhecimento facial, a autenticação administrativa, a segurança do backend ou qualquer outra decisão registrada. Sem o comando explícito, as adaptações permanecem no plano.


## Objetivo da demonstração e etapa visual futura

Todo o processo planejado tem o objetivo de simular o cliente chegando à residência, digitando sua senha, validando seu rosto e tendo a porta aberta pela fechadura. Como não há uma porta física conectada para essa demonstração, a experiência utilizará a representação visual da fechadura e a câmera do computador, mantendo o fluxo real de autenticação, cadastro e reconhecimento.

Depois que **todas as etapas anteriores deste arquivo estiverem concluídas** e o fluxo for realizado com sucesso, deverá aparecer uma representação gráfica de uma porta abrindo para completar a simulação.

A aparência e o comportamento dessa representação serão discutidos posteriormente, somente após a conclusão de todas as etapas anteriores. Não projetar nem implementar essa animação agora. A animação será uma simulação visual e não deverá ser apresentada como confirmação de acionamento físico; qualquer indicação de abertura física real continuará dependendo de `door_opened: true`.


## Calibração validada com a câmera real de João

Após diagnóstico com capturas reais e autorização explícita de João, o backend foi calibrado para esta webcam:

- `DETECTOR_SCORE_THRESHOLD = 0.85`, configurável por variável de ambiente;
- `MIN_FACE_BLUR_SCORE = 20`, configurável por variável de ambiente;
- tamanho mínimo do rosto, exigência de apenas uma pessoa, validação prévia do PIN e comparação da identidade permanecem ativos;
- os 10 testes do backend passaram após cada calibração;
- o morador `joão` foi cadastrado com uma captura real que atendeu aos critérios;
- o fluxo completo foi validado com PIN e uma nova captura real, resultando em `ACESSO AUTORIZADO` e `Identidade confirmada, joão`;
- `door_opened` permaneceu falso porque o acionamento físico está desativado; nenhum relé foi acionado;
- as imagens temporárias usadas no diagnóstico foram removidas.
