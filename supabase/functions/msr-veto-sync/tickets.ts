const REPORT_CATEGORY = '1569612882994532412';
const DISCORD_API = 'https://discord.com/api/v10';

type Database = (path: string, init?: RequestInit) => Promise<unknown>;

export async function syncReportTickets(guild: string, auth: HeadersInit, db: Database) {
  const now = new Date().toISOString();
  const write = (table: string, key: string, body: unknown) => db(`${table}?on_conflict=${key}`, {
    method: 'POST', headers: { Prefer: 'resolution=merge-duplicates,return=minimal' }, body: JSON.stringify(body),
  });
  const state = (id: string, name: string | null, status: string, scanned: number) => write('msr_report_ticket_sync_state', 'channel_id', {
    channel_id: id, channel_name: name, last_checked: now, last_status: status, scanned,
  });
  const get = async (path: string) => {
    let r = await fetch(DISCORD_API + path, { headers: auth });
    if (r.status === 429) {
      const wait = Number(r.headers.get('retry-after'));
      if (Number.isFinite(wait) && wait > 0 && wait <= 3) {
        await new Promise(resolve => setTimeout(resolve, wait * 1000));
        r = await fetch(DISCORD_API + path, { headers: auth });
      }
    }
    return r;
  };
  try {
    const response = await get(`/guilds/${guild}/channels`);
    if (!response.ok) {
      await state(REPORT_CATEGORY, null, `discord_${response.status}`, 0);
      return;
    }
    const channels = await response.json();
    if (!Array.isArray(channels)) throw Error('invalid_channels');
    let category = channels.find(c => c.id === REPORT_CATEGORY);
    if (!category) {
      const direct = await get(`/channels/${REPORT_CATEGORY}`);
      if (!direct.ok) {
        await state(REPORT_CATEGORY, null, `category_discord_${direct.status}`, 0);
        return;
      }
      category = await direct.json();
      if (category.guild_id !== guild) {
        await state(REPORT_CATEGORY, null, 'different_guild', 0);
        return;
      }
    }
    let tickets: any[] = [];
    if (category.type === 4) {
      tickets = channels.filter(c => c.parent_id === REPORT_CATEGORY && (c.type === 0 || c.type === 5));
    } else if (category.type === 0 || category.type === 5) {
      // A ticket-panel message channel is not a category. Only numbered ticket siblings
      // (not arbitrary other channels) and threads belonging to this exact panel are in scope.
      const ticketName = (name: string) => /^(?:(?:report|ticket|report-ticket)[\s_-]*)?\d{1,12}$/i.test(String(name || '').normalize('NFKC').trim());
      if (category.parent_id) tickets = channels.filter(c => c.id !== REPORT_CATEGORY && c.parent_id === category.parent_id && c.type === 0 && ticketName(c.name));
      const threadResponse = await get(`/guilds/${guild}/threads/active`);
      if (threadResponse.ok) {
        const active = await threadResponse.json();
        tickets.push(...(active.threads || []).filter((t: any) => t.parent_id === REPORT_CATEGORY));
      }
    } else {
      await state(REPORT_CATEGORY, String(category.name || ''), `not_ticket_container_type_${category.type}`, 0);
      return;
    }
    let failures = 0;
    for (let i = 0; i < tickets.length; i += 4) {
      await Promise.all(tickets.slice(i, i + 4).map(async c => {
        let status = 'ok', scanned = 0;
        try {
          const messagesResponse = await get(`/channels/${c.id}/messages?limit=100`);
          if (!messagesResponse.ok) status = `discord_${messagesResponse.status}`;
          else {
            const messages = await messagesResponse.json();
            if (!Array.isArray(messages)) throw Error('invalid_messages');
            const rows = messages.filter(m => typeof m.id === 'string').map(m => ({
              message_id: m.id, channel_id: c.id, channel_name: String(c.name || ''),
              author_name: m.author?.global_name || m.author?.username || null,
              author_is_bot: Boolean(m.author?.bot), content: String(m.content || ''),
              attachments: (m.attachments || []).map((a: any) => ({ filename: a.filename, url: a.url, content_type: a.content_type })),
              embeds: m.embeds || [], source_timestamp: m.timestamp || null,
              updated_at: m.edited_timestamp || m.timestamp || now,
            }));
            if (rows.length) await write('msr_report_ticket_inbox', 'message_id', rows);
            scanned = rows.length;
          }
        } catch (_) { status = 'read_failed'; }
        if (status !== 'ok') failures++;
        await state(c.id, String(c.name || ''), status, scanned);
      }));
    }
    await state(REPORT_CATEGORY, String(category.name || ''), failures ? `partial_${failures}` : 'ok', tickets.length);
  } catch (_) {
    await state(REPORT_CATEGORY, null, 'sync_failed', 0);
  }
}
