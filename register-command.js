const appId = process.env.APP_ID;
const token = process.env.DISCORD_TOKEN;

if (!appId || !token) {
  throw new Error('Set APP_ID and DISCORD_TOKEN in the environment');
}

async function registerCommand() {
  const response = await fetch(
    `https://discord.com/api/v10/applications/${encodeURIComponent(appId)}/commands`,
    {
      method: 'PUT',
      headers: {
        authorization: `Bot ${token}`,
        'content-type': 'application/json'
      },
      body: JSON.stringify([{
        name: 'demo',
        description: 'Muestra un resultado ficticio de demostración',
        type: 1
      }])
    }
  );

  if (!response.ok) {
    throw new Error(`Discord command registration failed with HTTP ${response.status}`);
  }

  console.log('Registered the /demo command');
}

registerCommand().catch(error => {
  console.error(error.message);
  process.exitCode = 1;
});
