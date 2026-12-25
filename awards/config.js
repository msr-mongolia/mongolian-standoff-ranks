// Award order is the ceremony order. Nominees follow the list MSR confirmed on 25 Dec 2026.
// A category without a confirmed list keeps nominees: [] and the page says so. Winners never live in this file.
window.MSR_AWARDS_CONFIG = {
  ceremonyDate: '2027-01-09',
  season: ['MSL Major S2', 'SPS'],
  // Nicknames that match more than one MSR profile, or a profile now off the active roster: the season team they were nominated from.
  identity: { 'Genius': ['Genius', 'DS_61B25460306DC8DA991CE05E'], 'Ban': ['Ban', 'P2990'], 'fOrest': ['fOrest', 'P2990'], 's1lent': ['S1lent', 'W2990'] },
  // Optional: give a nominee a particular character, for example { 'Kitty': 'falcon' }. See models/agents for the names.
  agents: {},
  // Who walks out if the team wins: the last roster each team registered with MSR, and the date of that registration.
  // The live page reads the current list from the database; this copy is for the preview and for when the database is away.
  rosters: {
    '2990 Purple': { id: 'ds_1bfb44f322ee2ee387b01da7', confirmed: '2026-12-19', players: ['kenbe.scb', 'Jennie666', 'AGGOD', 'B.T', 'kago', 'kaizen', 'rain', 'ANNIHILATION'] },
    '2990 RED': { id: 'ds_9c51ef940061fe6ea58d69fc', confirmed: '2026-12-19', players: ['Keni', 'Woojin', 'excell.', 'Acse', 'OxiMx', 'D X', 'FURI', 'fOrest'] },
    '2990 White': { id: 'ds_5ee6f3beecf59dc3c6196f49', confirmed: '2026-11-14', players: ['Yuna', 'S1lent', 'Yakuya', 'Jerry', '7uan', 'smurfy', 'ABYraa'] },
    'Elite Kings': { id: 'ds_8871e98258bf73cafb935a72', confirmed: '2026-11-12', players: ['Savent', 'J u T t', 'Label', 'Vice', 'Trio', 'Storming', 'Economica'] },
    'EliteKingZz': { id: 'ds_286b21b874899423c6f7c160', confirmed: '2026-12-19', players: ['Hypexl', 'Tengerist', 'Aizen', 'Keiji', 'Frost', 'Teza', 'Koldplay'] },
    'EVERLASTED': { id: 'ds_6ea138d79f80a38599428fb4', confirmed: '2026-11-12', players: ['127', 'Liminar', 'Chronic', '17', 'Salvatore', 'Vyse', 'Benaruu', 'kkeniz'] },
    'Omega ForceZ': { id: 'ds_df21a75c3bf321ae7fc0010d', confirmed: '2026-12-19', players: ['Flying', 'Tsgto', 'Rinny', 'Fearshi', 'Raigo', 'Future', 'Sasori', 'Amarshi'] },
    'Restine': { id: 'ds_d6455b09e6560710b5a3666c', confirmed: '2026-11-25', players: ['Tengri', 'Yeji', 'Beny?', 'SarNar', 'kasuee', 'seiran', 'Silky', 'Mitee'] },
    'Starfire Nirvana Team': { id: 'ds_ff8f620cf6b1915c0e475801', confirmed: '2026-12-10', players: ['Ovalen', 'Hatsugami', 'NapO', 'NanTing', 'Qiu', 'AmaNEK', 'XBXB'] },
    'VAMP EMPIRE': { id: 'ds_b8ba2ec7e90713c104377816', confirmed: '2026-11-01', players: ['xane', 'kago', 'Break', 'Wish', 'Zepo', 'hyzel', 'savent'] }
  },
  posters: ['msr-awards', 'giant-slayer', 'breakout', 'consistent', 'big-match', 'caster', 'player'],
  awards: [
    { id: 'giant-slayer', title: 'Giant Slayer', kind: 'player', line: 'Against the strongest opponents, they refused to back down.', nominees: ['1ngenu1ty', '7uan', 'Ban', 'DrexeR', 'hatsugami', 'Hypexl', 'Jennie666', 'Ovalen', 's1lent', 'Yakuya'] },
    { id: 'breakout', title: 'Breakout Player', kind: 'player', line: 'New heights. New expectations.', nominees: ['fOrest', 'koldplay', 'OxiMx', 'raigo', 'Tengerist', 'Yakuya', 'you'] },
    { id: 'consistent', title: 'Most Consistent Player', kind: 'player', line: 'Match after match. Map after map.', nominees: ['1ngenu1ty', 'DrexeR', 'hatsugami', 'Hypexl', 'Jennie666', 'Keiji', 'Label', 'NanTing', 'Ovalen', 'Trio'] },
    { id: 'big-match', title: 'Big Match Player', kind: 'player', line: 'When the stakes are highest, the best rise to the occasion.', nominees: ['AGGOD', 'DrexeR', 'Fearshi.', 'Flying', 'Hypexl', 'J u T t', 'Jennie666', 'Keiji', 'Tsgto', 'Yakuya'] },
    { id: 'highlight', title: 'Highlight of the Year', kind: 'person', line: 'The play everyone remembers.', nominees: [] },
    { id: 'caster', title: 'Caster of the Year', kind: 'person', line: 'The voices behind every big moment.', nominees: ['Skylark', 'Sayko', 'Kitty', 'Frzee', 'inactive'] },
    { id: 'coach', title: 'Coach of the Year', kind: 'person', line: 'The mind behind the team.', nominees: [] },
    { id: 'igl', title: 'IGL of the Year', kind: 'player', line: 'The call that wins the round.', nominees: [] },
    { id: 'fan-favorite', title: 'Fan Favorite Player', kind: 'player', line: 'Chosen by the community.', nominees: [] },
    { id: 'player', title: 'Player of the Season', kind: 'player', line: 'The highest standard of individual excellence.', nominees: ['1ngenu1ty', 'Acse', 'AGGOD', 'DrexeR', 'Flying', 'Genius', 'hatsugami', 'Hypexl', 'Jennie666', 'Keiji', 'Label', 'Ovalen', 'Tsgto', 'Yakuya'] },
    { id: 'team', title: 'Team of the Year', kind: 'team', line: 'Five players. One standard.', nominees: ['2990 Purple', '2990 RED', '2990 White', 'Elite Kings', 'EliteKingZz', 'EVERLASTED', 'Omega ForceZ', 'Restine', 'Starfire Nirvana Team', 'VAMP EMPIRE'] }
  ]
};
