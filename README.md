# GymTracker - Personal Trainer Digital

Seu personal trainer digital no bolso. Treinos, evolução e progresso.

## Funcionalidades

- Treinos personalizados por objetivo
- Banco de 133 exercícios com fotos reais
- Evolução e gráficos de progresso
- Dados salvos na nuvem (Firebase)
- Login/registro para acessar de qualquer dispositivo

## Como usar

### Online
Acesse: https://welingtonaaaaa-svg.github.io/gymtracker/

### Configurar Firebase (para salvar dados na nuvem)

1. Acesse https://console.firebase.google.com/
2. Crie um novo projeto (nome: `gymtracker` ou similar)
3. Vá em **Project Settings** > **Your apps** > **Web** (ícone `</>`)
4. Copie a configuração e substitua em `js/firebase-config.js`:
   ```javascript
   const FIREBASE_CONFIG = {
     apiKey: "SUA_API_KEY",
     authDomain: "SEU-PROJETO.firebaseapp.com",
     projectId: "SEU-PROJETO",
     storageBucket: "SEU-PROJETO.appspot.com",
     messagingSenderId: "SEU_SENDER_ID",
     appId: "SEU_APP_ID"
   };
   ```
5. No Firebase Console, ative o **Firestore Database**
6. Ative o **Authentication** > **Email/Password**

### Local
1. Baixe os arquivos
2. Instale Python: https://www.python.org/downloads/
3. Execute: `python -m http.server 8080`
4. Abra: `http://localhost:8080`

## Tecnologias

- HTML5, CSS3, JavaScript puro
- Firebase (Authentication + Firestore)
- Chart.js para gráficos
- CSS Variables para temas

## Licença

MIT
