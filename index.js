const { Client, GatewayIntentBits } = require('discord.js');
const { joinVoiceChannel, createAudioPlayer, createAudioResource, AudioPlayerStatus } = require('@discordjs/voice');
const express = require('express');

const app = express();
app.get('/', (req, res) => res.send('Bot is alive!'));
app.listen(5000, () => console.log('Keep-alive server running on port 5000'));

const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildVoiceStates,
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.MessageContent
  ]
});

const RADIO_URL = "http://stream.live.vc.bbcmedia.co.uk/bbc_radio_one";
const CHANNEL_ID = "1448364665875988513";

let connection = null;
let player = null;

function startRadio(conn) {
  player = createAudioPlayer();
  const resource = createAudioResource(RADIO_URL);
  player.play(resource);
  conn.subscribe(player);

  player.on(AudioPlayerStatus.Idle, () => {
    console.log('Stream ended or stalled, reconnecting...');
    const resource2 = createAudioResource(RADIO_URL);
    player.play(resource2);
  });

  player.on('error', error => {
    console.error('Audio player error:', error.message);
    setTimeout(() => {
      const resource3 = createAudioResource(RADIO_URL);
      player.play(resource3);
    }, 5000);
  });
}

client.on('ready', async () => {
  console.log(`Logged in as ${client.user.tag}`);

  client.user.setPresence({
    status: 'online',
    activities: []
  });

  try {
    const channel = await client.channels.fetch(CHANNEL_ID);
    if (!channel || !channel.isVoiceBased()) {
      console.error('Channel not found or not a voice channel:', CHANNEL_ID);
      return;
    }

    connection = joinVoiceChannel({
      channelId: channel.id,
      guildId: channel.guild.id,
      adapterCreator: channel.guild.voiceAdapterCreator,
    });

    console.log(`Joined voice channel: ${channel.name}`);
    startRadio(connection);
  } catch (err) {
    console.error('Failed to join voice channel on startup:', err);
  }
});

client.on('interactionCreate', async interaction => {
  if (!interaction.isChatInputCommand()) return;

  if (interaction.commandName === 'join') {
    const channel = interaction.member.voice.channel;

    if (!channel) {
      return interaction.reply("Join a voice channel first!");
    }

    connection = joinVoiceChannel({
      channelId: channel.id,
      guildId: interaction.guild.id,
      adapterCreator: interaction.guild.voiceAdapterCreator,
    });

    startRadio(connection);
    return interaction.reply("Joined your voice channel and started playing radio!");
  }

  if (interaction.commandName === 'leave') {
    if (connection) {
      connection.destroy();
      connection = null;
      return interaction.reply("Left the voice channel.");
    }
    return interaction.reply("I'm not in a voice channel.");
  }
});

client.on('error', console.error);
process.on('unhandledRejection', console.error);

const token = process.env.DISCORD_TOKEN;
if (!token) {
  console.error('ERROR: DISCORD_TOKEN environment variable is not set.');
  process.exit(1);
}

client.login(token);
