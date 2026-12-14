import json, tempfile, os, sys
sys.path.insert(0, '.')
import server

server.DB_PATH = os.path.join(tempfile.mkdtemp(), 'test.db')
server.init_db()

raw = {
    'joueur': 'abc', 'version': '0.49.13', 'vaisseau': 'fleche', 'specialite': '',
    'cle_partie': 'k1', 'cause': 'mort', 'vague_max': 7, 'duree_s': 300.5,
    # vagues = LISTE DE DÉTAIL → la colonne parties.vagues garde le RÉSUMÉ
    'vagues': [{'vague': 1, 'duree_s': 8.4},
               {'vague': 2, 'duree_s': 15.1},
               {'vague': 2, 'duree_s': 12.0}],   # doublon (farm)
    'boss': [{'vague': 5, 'kind': 'monolith', 'traits': '-', 'pv': 900,
              'sec': 41.2, 'mort': True, 'ulti_part': 1, 'pieces': 3,
              'ouvertures': 2}],
    'morts': [{'vague': 6, 't_s': 280.1, 'cause': 'atterri',
               'source': 'lancier', 'x': 10, 'y': -5}],
}

p = server.valider_partie(raw)
assert p['_vag'], 'détail vagues perdu'
assert json.loads(p['vagues']) == {'1': 8.4, '2': 12.0}, p['vagues']

with server.db() as con:
    cols = ', '.join(server.PARTIES_COLS)
    marks = ', '.join('?' * len(server.PARTIES_COLS))
    pid = con.execute(
        f"INSERT INTO parties({cols}) VALUES({marks})",
        tuple(p[c] for c in server.PARTIES_COLS)).lastrowid
    for r in p['_vag']:
        con.execute('INSERT INTO vagues VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?)',
                    (pid, r['vague'], r.get('duree_s'), 0, 0, 0, 0,
                     None, 90, None, None, '', None))
    for r in raw['boss']:
        con.execute('INSERT INTO boss VALUES(?,?,?,?,?,?,?,?,?,?)',
                    (pid, r['vague'], r['kind'], r['traits'], r['pv'],
                     r['sec'], 1 if r['mort'] else 0, r['ulti_part'],
                     r['pieces'], r['ouvertures']))
    for r in raw['morts']:
        con.execute('INSERT INTO morts VALUES(?,?,?,?,?,?,?)',
                    (pid, r['vague'], r['t_s'], r['cause'], r['source'],
                     r['x'], r['y']))
    s = server.stats_stats(con)

assert s['vagues'] == {'1': 8.4, '2': 13.55}, s['vagues']   # MÉDIANE des doublons
assert s['boss']['monolith']['duree_mediane_s'] == 41.2
assert s['boss']['monolith']['pct_tues'] == 100.0
assert s['morts']['par_source']['lancier'] == 1
assert s['dernieres'][0]['version'] == '0.49.13'
json.dumps(s, ensure_ascii=False)
print('OK — résumé vagues + détail + stats cohérents')
