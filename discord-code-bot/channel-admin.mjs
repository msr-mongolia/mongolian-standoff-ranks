// Optional MSR channel-management commands. No role, permission or deletion commands.
import { ChannelType, PermissionFlagsBits, SlashCommandBuilder, MessageFlags } from 'discord.js';

const GUILD_ID = '1568348065595785316';
const tournamentSections = ['announcements', 'rules', 'roster', 'schedule', 'veto', 'result', 'chat'];
const marketSections = ['market-rules', 'sell-gold', 'buy-gold', 'seller-reviews', 'scam-report'];
const protectedIds = new Set(['1563893301269237812','1569612882994532412','1571085668149497897','1571086314294485022','1571110242102808586','1571086271026036816','1571086513003962368','1571086556033187860']);
const protectedName = /veto|vote|result|scoreboard|roster|registration|report|ticket|^\d{1,12}$/i;
const slug = s => s.trim().toLowerCase().replace(/[^a-z0-9-]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 45);
const commands = new SlashCommandBuilder().setName('msr-channels').setDescription('Manage MSR channels safely').setDefaultMemberPermissions(PermissionFlagsBits.ManageChannels)
  .addSubcommand(s => s.setName('list').setDescription('List existing channels and categories'))
  .addSubcommand(s => s.setName('market').setDescription('Create missing Gold Market category and channels'))
  .addSubcommand(s => s.setName('tournament').setDescription('Add missing tournament channels to a selected category').addStringOption(o => o.setName('name').setDescription('Tournament name, e.g. SPS').setRequired(true)).addChannelOption(o => o.setName('category').setDescription('Existing tournament category').addChannelTypes(ChannelType.GuildCategory).setRequired(true)))
  .addSubcommand(s => s.setName('category').setDescription('Create a category').addStringOption(o => o.setName('name').setDescription('Category name').setRequired(true)))
  .addSubcommand(s => s.setName('create').setDescription('Create a text channel').addStringOption(o => o.setName('name').setDescription('Channel name').setRequired(true)).addChannelOption(o => o.setName('category').setDescription('Parent category').addChannelTypes(ChannelType.GuildCategory).setRequired(true)))
  .addSubcommand(s => s.setName('rename').setDescription('Rename an existing channel without replacing it').addChannelOption(o => o.setName('channel').setDescription('Existing channel').setRequired(true)).addStringOption(o => o.setName('name').setDescription('New name').setRequired(true)))
  .addSubcommand(s => s.setName('position').setDescription('Change position without moving to another category').addChannelOption(o => o.setName('channel').setDescription('Existing channel').setRequired(true)).addIntegerOption(o => o.setName('position').setDescription('Position').setMinValue(0).setMaxValue(500).setRequired(true)));

export function installChannelAdmin(client) {
  // Only activate with explicit host configuration; never register globally.
  if (process.env.MSR_CHANNEL_ADMIN_ENABLED !== 'true') return;
  const admins = new Set((process.env.MSR_CHANNEL_ADMIN_IDS || '').split(',').map(x => x.trim()).filter(x => /^\d{17,20}$/.test(x)));
  let busy = false;
  client.once('ready', async () => {
    try {
      const guild = await client.guilds.fetch(GUILD_ID);
      const existing = await guild.commands.fetch();
      const old = existing.find(c => c.name === commands.name);
      if (old) await old.edit(commands.toJSON()); else await guild.commands.create(commands.toJSON());
      console.log('MSR channel administration command registered');
    } catch { console.error('MSR channel command registration failed'); }
  });
  client.on('interactionCreate', async i => {
    if (!i.isChatInputCommand() || i.commandName !== commands.name || i.guildId !== GUILD_ID) return;
    if (!(i.user.id === i.guild?.ownerId || admins.has(i.user.id)) || !i.memberPermissions?.has(PermissionFlagsBits.ManageChannels)) {
      await i.reply({ content: 'MSR authorized administrator only.', flags: MessageFlags.Ephemeral }); return;
    }
    if (busy) { await i.reply({ content: 'Another channel operation is running.', flags: MessageFlags.Ephemeral }); return; }
    busy = true;
    try {
      await i.deferReply({ flags: MessageFlags.Ephemeral });
      const guild = i.guild;
      const all = await guild.channels.fetch();
      const sub = i.options.getSubcommand();
      const reason = `MSR channel admin: ${i.user.id}`;
      const byName = (name, type, parentId = null) => all.filter(c => c?.name === name && c.type === type && (c.parentId || null) === parentId);
      async function ensureCategory(name) {
        const found = byName(name, ChannelType.GuildCategory);
        if (found.size > 1) throw Error('Duplicate category; select it manually.');
        return found.first() || guild.channels.create({ name, type: ChannelType.GuildCategory, reason });
      }
      async function ensureText(name, category) {
        const found = byName(name, ChannelType.GuildText, category.id);
        if (found.size) return false;
        if (all.some(c => c?.name === name)) throw Error('Channel name already exists elsewhere; review manually.');
        await guild.channels.create({ name, type: ChannelType.GuildText, parent: category.id, reason });
        return true;
      }
      if (sub === 'list') {
        const lines = [...all.values()].filter(Boolean).sort((a,b) => a.rawPosition-b.rawPosition).map(c => `${c.name} (${c.id})`);
        const text = lines.join('\n') || 'No channels.';
        if (text.length <= 1850) return await i.editReply(text);
        return await i.editReply({ content: `${lines.length} channels`, files: [{ attachment: Buffer.from(text), name: 'msr-channels.txt' }] });
      }
      if (sub === 'category') {
        const name = i.options.getString('name', true).trim();
        if (!name || name.length > 100) throw Error('Invalid category name.');
        const c = await ensureCategory(name);
        return await i.editReply(`Category ready: ${c.name}`);
      }
      if (sub === 'market' || sub === 'tournament') {
        const prefix = sub === 'market' ? 'gold-market' : slug(i.options.getString('name', true));
        if (!prefix) throw Error('Invalid tournament name.');
        const c = sub === 'market' ? await ensureCategory('💰 GOLD MARKET') : all.get(i.options.getChannel('category', true).id);
        if (!c || c.type !== ChannelType.GuildCategory) throw Error('Category not found.');
        const names = sub === 'market' ? marketSections : tournamentSections.map(s => `${prefix}-${s}`);
        let count = 0;
        for (const name of names) if (await ensureText(name, c)) count++;
        return await i.editReply(`${c.name}: ${count} channel(s) created; existing channels preserved.`);
      }
      if (sub === 'create') {
        const name = slug(i.options.getString('name', true));
        if (!name) throw Error('Invalid channel name.');
        const c = all.get(i.options.getChannel('category', true).id);
        if (!c || c.type !== ChannelType.GuildCategory) throw Error('Category not found.');
        return await i.editReply(await ensureText(name, c) ? `Created #${name}` : `#${name} already exists.`);
      }
      const c = all.get(i.options.getChannel('channel', true).id);
      if (!c || c.isThread()) throw Error('Select a server channel, not a thread.');
      if (sub === 'rename') {
        if (protectedIds.has(c.id) || protectedName.test(c.name.normalize('NFKC'))) throw Error('Bot-connected channel name is protected.');
        const raw = i.options.getString('name', true).trim();
        const name = c.isTextBased() ? slug(raw) : raw;
        if (!name || name.length > 100) throw Error('Invalid channel name.');
        await c.setName(name, reason);
      } else if (sub === 'position') {
        await c.setPosition(i.options.getInteger('position', true), { reason });
      }
      await i.editReply(`Updated ${c.name} (${c.id}); ID and messages preserved.`);
    } catch (err) {
      // Discord may have accepted preceding steps; no blind retry.
      console.error('MSR channel operation failed:', err?.code || err?.name || 'unknown');
      await i.editReply('Operation stopped. Some preceding changes may have succeeded; run /msr-channels list before retrying.').catch(() => {});
    } finally { busy = false; }
  });
}
