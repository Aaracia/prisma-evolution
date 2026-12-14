#!/usr/bin/env python3
"""Serveur GEO SWARM : fichiers statiques + BASE DE DONNÉES des parties.

Même rôle que `python3 -m http.server`, avec une amélioration : chaque réponse
emporte un en-tête `Cache-Control: no-store`, pour que le navigateur ne rejoue
jamais d'ancien fichier — pratique quand on joue depuis une autre machine.

DB1 (v0.49.13) — base SQLite des parties :
  - `data/stats.db` (créée au lancement si absente) ; rien ne sort du réseau local.
  - `POST /api/partie`    : enregistre UNE partie (joueurs anonymes + parties
                            + tables de détail vagues/morts/choix/boss/ultimes/
                            sources_degats/perf) dans UNE transaction. Corps ≤ 2 Mo.
                            LIVE1 (v0.55.8) : UPSERT par cle_partie — l'instantané
                            'en_cours' MET À JOUR la ligne (derniere_maj horodatée à
                            chaque réception ; les tables filles sont réinsérées).
  - `GET /api/encours`    : LIVE1 — les parties EN COURS (reçues depuis moins de
                            10 min) ; muette depuis plus de 5 min : « abandonnée ».
  - `GET /api/stats`      : agrégats JSON pour stats.html (vaissaux, boss, vagues,
                            cartes proposées/prises, causes de mort, fps, perf…).
  - `GET /api/parties.csv`: export CSV de toutes les parties.
  Tout le reste (fichiers statiques, no-store) est inchangé.

Lancement :  python3 server.py   (ou `npm start`)
Puis       : http://localhost:8080  et sur le réseau local : http://<ip-du-mac>:8080
"""

import csv
import functools
import io
import json
import os
import sqlite3
import statistics
import time
import uuid as uuid_mod
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
DATA_DIR = os.path.join(BASE_DIR, 'data')
DB_PATH = os.path.join(DATA_DIR, 'stats.db')

MAX_BODY = 2 * 1024 * 1024          # 2 Mo (détails de partie inclus)
TXT_MAX = 200                       # chaînes ≤ 200 caractères (sauf les JSON)

SCHEMA = """
CREATE TABLE IF NOT EXISTS joueurs (
  id      TEXT PRIMARY KEY,          -- uuid anonyme (prêt pour les comptes)
  cree    TEXT,
  pseudo  TEXT NULL,
  dernier TEXT);
CREATE TABLE IF NOT EXISTS parties (
  id              INTEGER PRIMARY KEY,
  recu            TEXT,               -- date ISO au moment de la réception
  version         TEXT,
  vaisseau        TEXT,
  specialite      TEXT,
  niveau_vaisseau INTEGER,
  vague_max       INTEGER,
  duree_s         REAL,
  score           INTEGER,
  cause           TEXT,               -- 'mort' | 'saut' | 'abandon' | 'en_cours' (LIVE1)
  boss_tues       INTEGER,
  kills           INTEGER,
  frolements      INTEGER,
  xp_gagnee       INTEGER,
  cycle_max       INTEGER DEFAULT 1,    -- SAUT2a : le cycle ATTEINT de la partie (1 = jamais sauté)
  sauts           INTEGER DEFAULT 0,    -- SAUT2a : les sauts quantiques faits DANS la partie
  appareil        TEXT,               -- navigateur / taille d'écran
  cartes          TEXT,               -- JSON [{id, niveau}]
  arbre           TEXT,               -- JSON {branche: rang}
  boss            TEXT,               -- JSON le __bossLog de la partie
  vagues          TEXT,               -- JSON {vague: durée de nettoyage en s}
  evenements      TEXT,               -- JSON [{id, ok}] événements joués/réussis
  cle_partie      TEXT UNIQUE,        -- uuid de la partie (LIVE1 : UPSERT — mise à jour)
  derniere_maj    TEXT);              -- LIVE1 : réception ISO de la DERNIÈRE mise à jour
CREATE TABLE IF NOT EXISTS vagues (
  partie_id INTEGER, vague INTEGER, duree_s REAL, kills INTEGER,
  vies_perdues INTEGER, degats_recus REAL, dps_moyen REAL, regul_k REAL,
  pv_ennemi_base INTEGER, evenement TEXT, modificateur TEXT, forge TEXT,
  puissance REAL);
CREATE TABLE IF NOT EXISTS morts (
  partie_id INTEGER, vague INTEGER, t_s REAL, cause TEXT, source TEXT, x REAL, y REAL);
CREATE TABLE IF NOT EXISTS choix (
  partie_id INTEGER, vague INTEGER, proposees TEXT, prise TEXT, relance INTEGER,
  bannie TEXT, temps_choix_s REAL);
CREATE TABLE IF NOT EXISTS boss (
  partie_id INTEGER, vague INTEGER, kind TEXT, traits TEXT, pv INTEGER, sec REAL,
  mort INTEGER, ulti_part INTEGER, pieces INTEGER, ouvertures INTEGER);
CREATE TABLE IF NOT EXISTS ultimes (
  partie_id INTEGER, vague INTEGER, t_s REAL, vaisseau TEXT, degats REAL);
CREATE TABLE IF NOT EXISTS sources_degats (
  partie_id INTEGER, source TEXT, total REAL);
CREATE TABLE IF NOT EXISTS perf (
  partie_id INTEGER, t_s REAL, fps_moyen REAL, fps_min REAL, ennemis INTEGER,
  projectiles INTEGER);
CREATE TABLE IF NOT EXISTS gels (         -- BOSS1 : les FREEZES (> 120 ms) mesurés chez le joueur
  partie_id INTEGER, t_s REAL, ms REAL, vague INTEGER, boss TEXT,
  phase INTEGER, ennemis INTEGER, tirs INTEGER, particules INTEGER,
  musique TEXT);
CREATE TABLE IF NOT EXISTS catalogue (
  id TEXT PRIMARY KEY);               -- union des ids de cartes connus (pour « jamais prises »)
CREATE INDEX IF NOT EXISTS idx_vagues  ON vagues(partie_id);
CREATE INDEX IF NOT EXISTS idx_morts   ON morts(partie_id);
CREATE INDEX IF NOT EXISTS idx_choix   ON choix(partie_id);
CREATE INDEX IF NOT EXISTS idx_boss    ON boss(partie_id);
CREATE INDEX IF NOT EXISTS idx_ultimes ON ultimes(partie_id);
CREATE INDEX IF NOT EXISTS idx_sources ON sources_degats(partie_id);
CREATE INDEX IF NOT EXISTS idx_perf    ON perf(partie_id);
CREATE INDEX IF NOT EXISTS idx_gels    ON gels(partie_id);
"""

PARTIES_COLS = ['recu', 'version', 'vaisseau', 'specialite', 'niveau_vaisseau',
                'vague_max', 'duree_s', 'score', 'cause', 'boss_tues', 'kills',
                'frolements', 'xp_gagnee', 'cycle_max', 'sauts',
                'appareil', 'cartes', 'arbre', 'boss',
                'vagues', 'evenements', 'derniere_maj', 'cle_partie']


def db():
    """Connexion SQLite (une par requête : le serveur est threaded)."""
    con = sqlite3.connect(DB_PATH, timeout=10)
    con.row_factory = sqlite3.Row
    return con


def _migrate_parties(con):
    """SAUT2a — les bases DÉJÀ CRÉÉES n'ont ni `cycle_max` ni `sauts`
    (CREATE TABLE IF NOT EXISTS ne les ajoute pas) : ALTER ici."""
    cols = {r['name'] for r in con.execute('PRAGMA table_info(parties)')}
    if 'cycle_max' not in cols:
        con.execute('ALTER TABLE parties ADD COLUMN cycle_max INTEGER DEFAULT 1')
    if 'sauts' not in cols:
        con.execute('ALTER TABLE parties ADD COLUMN sauts INTEGER DEFAULT 0')
    if 'derniere_maj' not in cols:         # LIVE1 — la DERNIÈRE réception horodatée
        con.execute('ALTER TABLE parties ADD COLUMN derniere_maj TEXT')


def init_db():
    os.makedirs(DATA_DIR, exist_ok=True)
    with db() as con:
        con.executescript(SCHEMA)
        _migrate_parties(con)


# ---------------------------------------------------------------------------
# Validation du corps de POST /api/partie (types bornés, jamais de SQL à la main)
# ---------------------------------------------------------------------------

def _txt(v, max_len=TXT_MAX):
    if v is None:
        return ''
    s = str(v)[:max_len]
    return s


def _num(v, lo=0.0, hi=None, default=0.0):
    """Nombre borné (float) ; défaut si absent/invalide."""
    try:
        x = float(v)
    except (TypeError, ValueError):
        return default
    if x != x or x in (float('inf'), float('-inf')):   # NaN / inf
        return default
    if hi is not None:
        x = min(x, hi)
    return max(x, lo)


def _int(v, lo=0, hi=10 ** 9):
    return int(round(_num(v, lo, hi)))


def _json_list(v):
    """Liste de dicts venant du JSON ; sinon []."""
    return [r for r in v if isinstance(r, dict)] if isinstance(v, list) else []


def valider_partie(p):
    """Corps JSON → dict prêt à insérer (types validés et bornés)."""
    if not isinstance(p, dict):
        return None
    d = {}
    for col in ('version', 'vaisseau', 'specialite', 'cause', 'appareil'):
        d[col] = _txt(p.get(col))
    d['recu'] = time.strftime('%Y-%m-%dT%H:%M:%S')
    d['derniere_maj'] = d['recu']           # LIVE1 : posée À CHAQUE réception
    d['niveau_vaisseau'] = _int(p.get('niveau_vaisseau'), 0, 999)
    d['vague_max'] = _int(p.get('vague_max'), 0, 500)
    d['duree_s'] = _num(p.get('duree_s'), 0.0, 86400.0)
    d['score'] = _int(p.get('score'), -(10 ** 9), 10 ** 9)
    d['boss_tues'] = _int(p.get('boss_tues'))
    d['kills'] = _int(p.get('kills'))
    d['frolements'] = _int(p.get('frolements'))
    d['xp_gagnee'] = _int(p.get('xp_gagnee'))
    d['cycle_max'] = max(1, _int(p.get('cycle_max')))      # SAUT2a : le cycle ATTEINT (défaut 1 — jamais sauté ; _num ne borde PAS son défaut)
    d['sauts'] = _int(p.get('sauts'))                   # SAUT2a : les sauts DE LA partie
    for col in ('cartes', 'arbre', 'boss', 'evenements'):
        val = p.get(col)
        d[col] = json.dumps(val, ensure_ascii=False)[:10 ** 7] if val is not None else '[]'
    # `vagues` : le jeu envoie sa LISTE DE DÉTAIL — la colonne garde LE RÉSUMÉ
    # {vague: durée de nettoyage en s} (le détail vit dans la table vagues).
    vag = p.get('vagues')
    if isinstance(vag, list):
        res = {}
        for r in vag:
            if isinstance(r, dict) and r.get('vague') is not None:
                res[str(_int(r['vague']))] = _num(r.get('duree_s'), 0, 86400)
        d['_vag'] = vag
        d['vagues'] = json.dumps(res, ensure_ascii=False)
    else:
        d['_vag'] = []
        d['vagues'] = json.dumps(vag if vag is not None else {}, ensure_ascii=False)
    cle = _txt(p.get('cle_partie'), 64) or str(uuid_mod.uuid4())
    d['cle_partie'] = cle
    d['_joueur'] = _txt(p.get('joueur'), 64) or None
    return d


# ---------------------------------------------------------------------------
# GET /api/stats — agrégats JSON
# ---------------------------------------------------------------------------

def _median(xs):
    return round(statistics.median(xs), 2) if xs else None


# LIVE1 — LA PARTIE EN COURS : fantôme (> 5 min sans réception) et fenêtre
ENCOURS_MIN = 600          # /api/encours : reçues depuis moins de 10 min
FANTOME_S = 300            # muette depuis 5 min → affichée « abandonnée »


def _age_s(iso):
    """Secondes écoulées depuis un horodatage ISO LOCAL (None si illisible)."""
    if not iso:
        return None
    try:
        t = time.mktime(time.strptime(str(iso)[:19], '%Y-%m-%dT%H:%M:%S'))
    except ValueError:
        return None
    return max(0.0, time.time() - t)


def stats_encours(con):
    """LIVE1 — les parties EN COURS (cause 'en_cours', reçues depuis < 10 min).
    Le fantôme (> 5 min sans nouvelles) est SIGNALÉ au CALCUL — la base n'est
    jamais réécrite. Tri : la plus fraîche d'abord."""
    out = []
    for r in con.execute(
            "SELECT cle_partie, vaisseau, vague_max, score, duree_s, cycle_max,"
            " derniere_maj FROM parties WHERE cause = 'en_cours'"
            ' ORDER BY derniere_maj DESC'):
        age = _age_s(r['derniere_maj'])
        if age is None or age > ENCOURS_MIN:
            continue
        boss = con.execute(                              # le DERNIER boss rencontré
            'SELECT vague, kind, traits, pv, sec, mort FROM boss'
            ' WHERE partie_id = (SELECT id FROM parties WHERE cle_partie = ?)'
            ' ORDER BY rowid DESC LIMIT 1', (r['cle_partie'],)).fetchone()
        out.append({'cle_partie': r['cle_partie'], 'vaisseau': r['vaisseau'],
                    'vague_max': r['vague_max'], 'score': r['score'],
                    'duree_s': r['duree_s'], 'cycle_max': r['cycle_max'],
                    'derniere_maj': r['derniere_maj'], 'age_s': round(age),
                    'fantome': age > FANTOME_S,
                    'boss': dict(boss) if boss else None})
    return out


def stats_stats(con):
    s = {}
    # LIVE1 — les agrégats GLOBAUX EXCLUENT les parties 'en_cours' (une run
    # encore en jeu ne fausse ni moyennes NI records) : elles vivent dans
    # /api/encours. `hors_p` vise la table parties, `hors_ens` ses tables filles.
    hors_p = "cause <> 'en_cours'"
    hors_ens = "partie_id IN (SELECT id FROM parties WHERE cause <> 'en_cours')"

    # -- en-tête : nombre de parties, vague record, temps total
    row = con.execute('SELECT COUNT(*) AS n, COALESCE(MAX(vague_max),0) AS vm,'
                      ' COALESCE(SUM(duree_s),0) AS dt FROM parties'
                      f' WHERE {hors_p}').fetchone()
    s['total'] = {'parties': row['n'], 'vague_record': row['vm'],
                  'duree_totale_s': round(row['dt'], 1)}

    # -- par vaisseau : parties, vague max moyenne et record, durée moyenne
    s['par_vaisseau'] = {}
    for r in con.execute('SELECT vaisseau, COUNT(*) AS n,'
                         ' AVG(vague_max) AS vm, MAX(vague_max) AS vr,'
                         f' AVG(duree_s) AS d FROM parties WHERE {hors_p}'
                         ' GROUP BY vaisseau'):
        s['par_vaisseau'][r['vaisseau'] or '?'] = {
            'parties': r['n'], 'vague_moy': round(r['vm'] or 0, 1),
            'vague_record': r['vr'], 'duree_moy_s': round(r['d'] or 0, 1)}

    # -- par spécialité
    s['par_specialite'] = {}
    for r in con.execute('SELECT specialite, COUNT(*) AS n,'
                         ' AVG(vague_max) AS vm, AVG(duree_s) AS d FROM parties'
                         f' WHERE {hors_p} GROUP BY specialite'):
        s['par_specialite'][r['specialite'] or 'Aucune'] = {  # DB1b : la spécialité vide s'affiche « Aucune », plus « ? »
            'parties': r['n'], 'vague_moy': round(r['vm'] or 0, 1),
            'duree_moy_s': round(r['d'] or 0, 1)}

    # -- cartes les plus prises (+ vague moyenne atteinte quand on la prend)
    cartes = {}
    for r in con.execute(f'SELECT vague_max, cartes FROM parties WHERE {hors_p}'):
        try:
            liste = json.loads(r['cartes'] or '[]')
        except (ValueError, TypeError):
            continue
        vus = set()
        for c in liste:
            cid = str(c.get('id')) if isinstance(c, dict) else str(c)
            vus.add(cid)
        for cid in vus:
            e = cartes.setdefault(cid, {'n': 0, 'vagues': []})
            e['n'] += 1
            e['vagues'].append(r['vague_max'])
    s['cartes_prises'] = sorted(
        [{'id': k, 'n': v['n'], 'vague_moy': round(sum(v['vagues']) / len(v['vagues']), 1)}
         for k, v in cartes.items()], key=lambda x: -x['n'])

    # -- Cartes : taux de PRISE quand proposée, jamais prises, relances/bannis
    proposees = {}      # id -> nb de propositions
    prises = {}         # id -> nb de prises (via les écrans de choix)
    relances = bannis = n_choix = 0
    for r in con.execute(f'SELECT proposees, prise, relance, bannie FROM choix'
                         f' WHERE {hors_ens}'):
        n_choix += 1
        relances += r['relance'] or 0
        if r['bannie']:
            bannis += 1
        try:
            for c in json.loads(r['proposees'] or '[]'):
                cid = str(c.get('id')) if isinstance(c, dict) else str(c)
                proposees[cid] = proposees.get(cid, 0) + 1
        except (ValueError, TypeError):
            pass
        if r['prise']:
            prises[r['prise']] = prises.get(r['prise'], 0) + 1
    s['choix'] = {
        'ecrans': n_choix, 'relances': relances, 'bannis': bannis,
        'par_carte': sorted(
            [{'id': k, 'proposees': proposees[k], 'prises': prises.get(k, 0),
              'taux_prise': round(prises.get(k, 0) / proposees[k], 3)}
             for k in proposees], key=lambda x: -x['proposees'])}
    # DB1b : « jamais prises » = PROPOSÉES au moins une fois ET jamais prises —
    # plus TOUT le catalogue (sinon la 1ʳᵉ partie, sans écran de choix, listait
    # toutes les cartes comme « proposées »).
    jamais_prises = sorted(k for k in proposees if k not in prises)
    s['choix']['jamais_prises'] = jamais_prises

    # -- boss : par kind, nombre + durée médiane du combat + % tués
    s['boss'] = {}
    for r in con.execute(f'SELECT kind, sec, mort FROM boss WHERE {hors_ens}'):
        s['boss'].setdefault(r['kind'] or '?', {'n': 0, 'secs': [], 'tues': 0})
        s['boss'][r['kind'] or '?']['n'] += 1
        if r['sec'] is not None:
            s['boss'][r['kind'] or '?']['secs'].append(r['sec'])
        s['boss'][r['kind'] or '?']['tues'] += 1 if r['mort'] else 0
    for k, v in s['boss'].items():
        v['duree_mediane_s'] = _median(v.pop('secs'))
        v['pct_tues'] = round(100.0 * v['tues'] / v['n'], 1) if v['n'] else None

    # -- causes de mort (par type d'ennemi, par vague)
    s['morts'] = {'total': 0, 'par_source': {}, 'par_vague': {}, 'par_cause': {}}
    for r in con.execute(f'SELECT vague, cause, source FROM morts WHERE {hors_ens}'):
        s['morts']['total'] += 1
        for champ, cle in (('source', 'par_source'), ('vague', 'par_vague'),
                           ('cause', 'par_cause')):
            k = str(r[champ]) if r[champ] is not None else '?'
            s['morts'][cle][k] = s['morts'][cle].get(k, 0) + 1

    # -- vagues : durée médiane de nettoyage par vague
    durees = {}
    for r in con.execute(f'SELECT vague, duree_s FROM vagues'
                         f" WHERE duree_s IS NOT NULL AND {hors_ens}"):
        durees.setdefault(r['vague'], []).append(r['duree_s'])
    s['vagues'] = {str(v): _median(ds) for v, ds in sorted(durees.items()) if v is not None}

    # -- événements (joués / réussis)
    evts = {}
    for r in con.execute(f'SELECT evenements FROM parties WHERE {hors_p}'):
        try:
            for e in json.loads(r['evenements'] or '[]'):
                if isinstance(e, dict):
                    k = str(e.get('id', '?'))
                    ev = evts.setdefault(k, {'joues': 0, 'reussis': 0})
                    ev['joues'] += 1
                    if e.get('ok'):
                        ev['reussis'] += 1
        except (ValueError, TypeError):
            pass
    s['evenements'] = evts

    # -- ultimes par vaisseau (nombre + dégâts moyens)
    ulti = {}
    for r in con.execute(f'SELECT vaisseau, degats FROM ultimes WHERE {hors_ens}'):
        k = r['vaisseau'] or '?'
        e = ulti.setdefault(k, {'n': 0, 'degats': []})
        e['n'] += 1
        if r['degats'] is not None:
            e['degats'].append(r['degats'])
    s['ultimes'] = {k: {'n': v['n'], 'degats_moyens': round(sum(v['degats']) / len(v['degats']), 1)
                        if v['degats'] else None} for k, v in ulti.items()}

    # -- performance : fps moyen par appareil (+ min global)
    perf = {}
    for r in con.execute("SELECT p.appareil AS appareil, f.fps_moyen AS fps,"
                         " f.fps_min AS fm FROM perf f JOIN parties p"
                         " ON p.id = f.partie_id"
                         " WHERE p.cause <> 'en_cours'"):    # LIVE1 : idem
        k = r['appareil'] or '?'
        e = perf.setdefault(k, {'fps': [], 'min': []})
        if r['fps'] is not None:
            e['fps'].append(r['fps'])
        if r['fm'] is not None:
            e['min'].append(r['fm'])
    s['perf'] = {k: {'fps_moyen': round(sum(v['fps']) / len(v['fps']), 1) if v['fps'] else None,
                     'fps_min': min(v['min']) if v['min'] else None}
                 for k, v in perf.items()}

    # -- les 20 dernières parties (lignes résumées) — la partie EN COURS y figure ;
    #    sa cause fantôme (> 5 min sans réception) est calculée ICI, pas en base.
    s['dernieres'] = []
    for r in con.execute(
            'SELECT id, recu, version, vaisseau, specialite, niveau_vaisseau,'
            ' vague_max, duree_s, score, cause, derniere_maj'
            ' FROM parties ORDER BY id DESC LIMIT 20'):
        row = dict(r)
        if row['cause'] == 'en_cours':                   # LIVE1 — le fantôme
            age = _age_s(row['derniere_maj'])
            if age is not None and age > FANTOME_S:
                row['cause'] = 'abandonnée'               # au CALCUL uniquement
        s['dernieres'].append(row)

    return s


# ---------------------------------------------------------------------------
# Handler : statique (inchangé) + /api/*
# ---------------------------------------------------------------------------

class NoCacheHandler(SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header('Cache-Control', 'no-store, max-age=0')
        super().end_headers()

    # -- utilitaires -------------------------------------------------------
    def _json(self, obj, code=200):
        body = json.dumps(obj, ensure_ascii=False).encode('utf-8')
        self.send_response(code)
        self.send_header('Content-Type', 'application/json; charset=utf-8')
        self.send_header('Content-Length', str(len(body)))
        self.end_headers()
        try:
            self.wfile.write(body)
        except BrokenPipeError:
            pass

    # -- POST /api/partie ----------------------------------------------------
    def do_POST(self):
        if self.path.split('?')[0] != '/api/partie':
            return self._json({'ok': False, 'erreur': 'inconnu'}, 404)
        try:
            n = int(self.headers.get('Content-Length') or 0)
        except ValueError:
            n = 0
        if n > MAX_BODY:                                   # trop gros : 413
            self.rfile.read(n) if n < 8 * MAX_BODY else None
            return self._json({'ok': False, 'erreur': 'corps > 2 Mo'}, 413)
        try:
            p = json.loads(self.rfile.read(n).decode('utf-8')) if n else {}
        except (ValueError, UnicodeDecodeError):
            return self._json({'ok': False, 'erreur': 'JSON invalide'}, 400)
        d = valider_partie(p)
        if d is None:
            return self._json({'ok': False, 'erreur': 'corps invalide'}, 400)
        try:
            with db() as con:                              # UNE transaction pour tout
                if d['_joueur']:                           # joueur anonyme (1ère ligne)
                    maintenant = time.strftime('%Y-%m-%dT%H:%M:%S')
                    con.execute('INSERT OR IGNORE INTO joueurs(id, cree, dernier)'
                                ' VALUES(?,?,?)', (d['_joueur'], maintenant, maintenant))
                    con.execute('UPDATE joueurs SET dernier = ? WHERE id = ?',
                                (maintenant, d['_joueur']))
                cols = ', '.join(PARTIES_COLS)
                marks = ', '.join('?' * len(PARTIES_COLS))
                # LIVE1 — L'UPSERT PAR cle_partie : l'instantané 'en_cours' puis
                # l'envoi FINAL de la MÊME partie METTENT À JOUR sa ligne (tous les
                # champs) au lieu d'être IGNORÉS — rien ne se perd plus.
                sets = ', '.join(f'{c} = excluded.{c}' for c in PARTIES_COLS
                                 if c != 'cle_partie')
                con.execute(
                    f'INSERT INTO parties({cols}) VALUES({marks}) '
                    f'ON CONFLICT(cle_partie) DO UPDATE SET {sets}',
                    tuple(d[c] for c in PARTIES_COLS))
                pid = con.execute('SELECT id FROM parties WHERE cle_partie = ?',
                                  (d['cle_partie'],)).fetchone()['id']

                # -- tables de détail : EFFACER les lignes de cette partie puis
                #    RÉINSÉRER (simple et robuste — tout dans la transaction). ----
                for t in ('vagues', 'morts', 'choix', 'boss', 'ultimes',
                          'sources_degats', 'perf', 'gels'):
                    con.execute(f'DELETE FROM {t} WHERE partie_id = ?', (pid,))
                for r in d['_vag']:
                    con.execute(
                        'INSERT INTO vagues VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?)',
                        (pid, _int(r.get('vague')), _num(r.get('duree_s'), 0, 86400),
                         _int(r.get('kills')), _int(r.get('vies_perdues')),
                         _num(r.get('degats_recus'), 0, 1e9),
                         _num(r.get('dps_moyen'), 0, 1e9),
                         _num(r.get('regul_k'), -1e6, 1e9),
                         _int(r.get('pv_ennemi_base')),
                         _txt(r.get('evenement'), 40) or None,
                         _txt(r.get('modificateur'), 80) or None,
                         _txt(r.get('forge'), 120) or None,
                         _num(r.get('puissance'), -1e6, 1e9)))
                for r in _json_list(p.get('morts')):
                    con.execute(
                        'INSERT INTO morts VALUES(?,?,?,?,?,?,?)',
                        (pid, _int(r.get('vague')), _num(r.get('t_s'), 0, 86400),
                         _txt(r.get('cause'), 40) or None,
                         _txt(r.get('source'), 80) or None,
                         _num(r.get('x'), -1e6, 1e6), _num(r.get('y'), -1e6, 1e6)))
                for r in _json_list(p.get('choix')):
                    con.execute(
                        'INSERT INTO choix VALUES(?,?,?,?,?,?,?)',
                        (pid, _int(r.get('vague')),
                         json.dumps(r.get('proposees') or [], ensure_ascii=False)[:10 ** 6],
                         _txt(r.get('prise'), 64) or None,
                         1 if r.get('relance') else 0,
                         _txt(r.get('bannie'), 64) or None,
                         _num(r.get('temps_choix_s'), 0, 86400)))
                for r in _json_list(p.get('boss')):
                    con.execute(
                        'INSERT INTO boss VALUES(?,?,?,?,?,?,?,?,?,?)',
                        (pid, _int(r.get('vague')), _txt(r.get('kind'), 40) or None,
                         json.dumps(r.get('traits') or [], ensure_ascii=False)[:2000],
                         _int(r.get('pv'), 0, 1e8), _num(r.get('sec'), 0, 86400),
                         1 if r.get('mort') else 0, _int(r.get('ulti_part')),
                         _int(r.get('pieces')), _int(r.get('ouvertures'))))
                for r in _json_list(p.get('ultimes')):
                    con.execute(
                        'INSERT INTO ultimes VALUES(?,?,?,?,?)',
                        (pid, _int(r.get('vague')), _num(r.get('t_s'), 0, 86400),
                         _txt(r.get('vaisseau'), 64) or None,
                         _num(r.get('degats'), 0, 1e9)))
                src = p.get('sources')
                if isinstance(src, dict):                  # {source: total}
                    for k, v in src.items():
                        con.execute('INSERT INTO sources_degats VALUES(?,?,?)',
                                    (pid, _txt(k, 80), _num(v, 0, 1e9)))
                elif isinstance(src, list):
                    for r in _json_list(src):
                        con.execute('INSERT INTO sources_degats VALUES(?,?,?)',
                                    (pid, _txt(r.get('source'), 80),
                                     _num(r.get('total'), 0, 1e9)))
                for r in _json_list(p.get('perf')):
                    con.execute(
                        'INSERT INTO perf VALUES(?,?,?,?,?,?)',
                        (pid, _num(r.get('t_s'), 0, 86400),
                         _num(r.get('fps_moyen'), 0, 1000),
                         _num(r.get('fps_min'), 0, 1000),
                         _int(r.get('ennemis')), _int(r.get('projectiles'))))
                for r in _json_list(p.get('gels')):       # BOSS1 : les gels (> 120 ms)
                    con.execute(
                        'INSERT INTO gels VALUES(?,?,?,?,?,?,?,?,?,?)',
                        (pid, _num(r.get('t'), 0, 86400), _num(r.get('ms'), 0, 1e5),
                         _int(r.get('vague')), _txt(r.get('boss'), 40) or None,
                         _int(r.get('phase')), _int(r.get('ennemis')),
                         _int(r.get('tirsEnnemis')), _int(r.get('particules')),
                         _txt(r.get('musique'), 40) or None))
                for cid in (p.get('catalogue') if isinstance(p.get('catalogue'), list) else []):
                    cid = _txt(cid, 64)
                    if cid:
                        con.execute('INSERT OR IGNORE INTO catalogue(id) VALUES(?)', (cid,))
        except sqlite3.Error as e:
            return self._json({'ok': False, 'erreur': f'bdd : {e}'}, 500)
        self._json({'ok': True, 'id': pid})

    # -- GET /api/stats et /api/parties.csv -----------------------------------
    def do_GET(self):
        route = self.path.split('?')[0]
        if route == '/api/stats':
            try:
                with db() as con:
                    return self._json(stats_stats(con))
            except sqlite3.Error as e:
                return self._json({'erreur': f'bdd : {e}'}, 500)
        if route == '/api/parties.csv':
            try:
                with db() as con:
                    rows = con.execute(
                        'SELECT * FROM parties ORDER BY id').fetchall()
                buf = io.StringIO()          # CSV1 : csv.writer exige un FICHIER
                w = csv.writer(buf)          # (une LISTE levait TypeError → export vide)
                if rows:
                    cols = rows[0].keys()
                    w.writerow(cols)
                    for r in rows:
                        w.writerow([r[c] for c in cols])
                else:
                    w.writerow(PARTIES_COLS)
                body = '\ufeff'.encode('utf-8') + buf.getvalue().encode('utf-8')
                self.send_response(200)
                self.send_header('Content-Type', 'text/csv; charset=utf-8')
                self.send_header('Content-Disposition', 'attachment; filename="parties.csv"')
                self.send_header('Content-Length', str(len(body)))
                self.end_headers()
                self.wfile.write(body)
            except (sqlite3.Error, OSError):
                pass
            return
        if route == '/api/encours':                      # LIVE1 — parties en cours
            try:
                with db() as con:
                    return self._json({'encours': stats_encours(con)})
            except sqlite3.Error as e:
                return self._json({'erreur': f'bdd : {e}'}, 500)
        if route.startswith('/api/'):
            return self._json({'ok': False, 'erreur': 'inconnu'}, 404)
        super().do_GET()                                   # fichiers statiques (inchangé)


if __name__ == '__main__':
    PORT = 8080
    init_db()
    handler = functools.partial(NoCacheHandler, directory='.')
    server = ThreadingHTTPServer(('0.0.0.0', PORT), handler)  # 0.0.0.0 = visible sur le réseau
    # X16o — LES BANCS EN PARALLÈLE ouvrent des RAFALES de connexions (4
    # navigateurs × ~30 modules sans cache) : le backlog par défaut (5) RENVOYAIT
    # des CONNECTION_RESET. File plus large + threads daemon (rien ne traîne).
    server.request_queue_size = 128
    server.daemon_threads = True
    print(f'GEO SWARM — http://localhost:{PORT} (réseau : http://<ip-du-mac>:{PORT})')
    print(f'BDD parties : {DB_PATH}')
    print('Ctrl+C pour arrêter.')
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print('\nArrêté.')
