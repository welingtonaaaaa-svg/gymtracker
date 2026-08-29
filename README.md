# GymTracker — Personal Trainer Digital

Seu personal trainer digital no bolso. Treinos, evolução e progresso.

**v2.1.0**

## Funcionalidades

### Treino
- **Divisão montada por objetivo e dias por semana** (2 a 6 dias)
- **Seleção equilibrada de exercícios**: cada grupo muscular do dia recebe uma cota
  própria; o exercício principal fica fixo (para progressão de carga) e os
  acessórios giram a cada sessão
- Substituição automática dos exercícios cujo aparelho você não tem
- Troca manual de exercício e "pular" a qualquer momento
- Cronômetro de descanso grande, com anel de progresso, som, vibração e
  notificação com a tela apagada
- **Tela mantida acesa** durante o treino (Wake Lock)
- **Séries de aquecimento** geradas a partir da carga alvo (rampa 40/60/80%)
- **Calculadora de anilhas**: mostra como montar a barra
- **Progressão dupla**: sobe repetições dentro da faixa antes de somar peso
- Recordes pessoais por carga e por repetições, com som e vibração
- Treino em andamento sobrevive a bloqueio de tela, troca de app e reload
- Encerrar no meio salva o que foi feito

### Acompanhamento
- Banco de **133 exercícios** com foto, vídeo, execução, erros comuns e dicas
- **Busca e filtros** por nome, grupo muscular e equipamento
- **Volume semanal por músculo** contra a faixa recomendada (10 a 20 séries)
- Detecção de estagnação com sugestão de deload
- Histórico, calendário navegável e sequência semanal de metas
- Peso corporal e **medidas** (braço, peito, cintura, quadril, coxa, panturrilha)
- Resumo do treino compartilhável como imagem

### Dados
- Sincronização com Firebase (Authentication + Firestore)
- Funciona offline; o que foi treinado sem sinal é reenviado ao reconectar
- Indicador de sincronização sempre visível
- Backup em JSON com validação na importação

## Como usar

### Online
https://welingtonaaaaa-svg.github.io/gymtracker/

### Local
```bash
python -m http.server 8080
```
Depois abra `http://localhost:8080`.

Para instalar no celular pela rede local, use `Iniciar Servidor.bat`
(sobe um servidor HTTPS, necessário para PWA fora de `localhost`).

## Configurar o Firebase

1. Crie um projeto em https://console.firebase.google.com/
2. **Project Settings > Your apps > Web** e copie a configuração para
   `js/firebase-config.js`
3. Ative **Firestore Database** e **Authentication > Email/Password**
4. **Publique as regras de segurança** (passo obrigatório):
   ```bash
   firebase deploy --only firestore:rules
   ```
   As regras estão versionadas em `firestore.rules`. Sem publicá-las, um
   projeto criado em "modo de teste" fica aberto por 30 dias e depois
   **bloqueia toda escrita** — sem aviso nenhum do lado do app.

### Estrutura no Firestore

```
users/{uid}                  perfil, divisão, equipamentos, peso, medidas, preferências
users/{uid}/workouts/{id}    um documento por treino
```

Um documento por treino, e não um array único: o array reescrevia o histórico
inteiro a cada treino salvo e atingia o limite de 1 MB por documento em cerca
de dois anos de uso, com a escrita falhando em silêncio.

## Arquitetura

```
index.html              telas e modais
css/style.css           tema escuro, mobile-first
js/utils.js             datas em fuso local, anilhas, progressão, aquecimento
js/firebase-config.js   credenciais do Firebase
js/storage-firebase.js  persistência, sincronização e fila offline
js/exercises.js         banco de exercícios, divisões e similares
js/charts.js            wrapper sobre o Chart.js
js/app.js               controlador principal
service-worker.js       PWA: rede primeiro no código, cache primeiro na mídia
firestore.rules         regras de segurança
```

## Tecnologias

HTML5, CSS3 e JavaScript puro (sem build). Firebase para conta e nuvem,
Chart.js para gráficos, Service Worker para uso offline.

## Licença

MIT
