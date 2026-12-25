// Award order is the ceremony order. Nominees follow the list MSR confirmed on 25 Dec 2026.
// A category without a confirmed list keeps nominees: [] and the page says so. Winners never live in this file.
window.MSR_AWARDS_CONFIG = {
  ceremonyDate: '2027-01-09',
  season: ['MSL Major S2', 'SPS'],
  // Nicknames that match more than one MSR profile, or a profile now off the active roster: the season team they were nominated from.
  identity: { 'Genius': ['Genius', 'DS_61B25460306DC8DA991CE05E'], 'Ban': ['Ban', 'P2990'], 'fOrest': ['fOrest', 'P2990'], 's1lent': ['S1lent', 'W2990'] },
  // Optional: give a nominee a particular character, for example { 'Kitty': 'falcon' }. See models/agents for the names.
  agents: {},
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
    { id: 'team', title: 'Team of the Year', kind: 'team', line: 'Five players. One standard.', nominees: ['2990 Purple', '2990 RED', '2990 White', 'Elite Kings', 'EliteKingZz', 'EVERLASTED', 'Omega ForceZ', 'Restine', 'Starfire Nirvana Team', 'VAMP EMPIRE'] },
    { id: 'player', title: 'Player of the Season', kind: 'player', line: 'The highest standard of individual excellence.', nominees: ['1ngenu1ty', 'Acse', 'AGGOD', 'DrexeR', 'Flying', 'Genius', 'hatsugami', 'Hypexl', 'Jennie666', 'Keiji', 'Label', 'Ovalen', 'Tsgto', 'Yakuya'] }
  ]
};
