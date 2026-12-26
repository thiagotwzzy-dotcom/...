# Bot de Discord de demostración

Este proyecto registra el comando `/demo` y responde con un resultado
completamente ficticio. No importa ni ejecuta Pyrenaper y no consulta ni
almacena datos personales.

## Requisitos

- Node.js 20.6 o posterior
- Una aplicación de Discord con un bot y comandos de aplicación habilitados
- Un endpoint público HTTPS para recibir interacciones

## Configuración

1. Copiá `.env.example` a `.env` y completá `APP_ID`, `DISCORD_TOKEN` y
   `DISCORD_PUBLIC_KEY` desde la página de tu aplicación en Discord.
2. Registrá el comando ejecutando `npm run register`.
3. Publicá el proyecto en un host HTTPS y ejecutá `npm start`.
4. En Discord Developer Portal, configurá **Interactions Endpoint URL** como
   `https://TU-DOMINIO/interactions`. El endpoint valida la firma Ed25519 de
   cada solicitud.
5. Invitá la aplicación a tu servidor con el scope `applications.commands`.

El endpoint también ofrece `GET /health` para comprobar que el servidor está
activo. El comando usa una respuesta efímera, visible solo para quien lo ejecuta.

No subas `.env` ni compartas el token del bot. Para probar localmente:

```sh
npm test
```
