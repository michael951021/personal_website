#!/usr/bin/env python3
"""Refresh content/writing/data/montezuma-{nov7,nov21}.json from the gowu-montezuma project.

Usage: scripts/export_montezuma.py [GOWU_MONTEZUMA_DIR]   (default ../gowu-montezuma)

Reuses the project's own log readers (scripts/build_research_page.py) for the training curves, and reads
research/lr_gowu/hub/gate_metrics.json (room-7 gate metrics per 10M frames, from the GWRW episode logs),
research/lr_gowu/gate/trace.json (one recorded crossing) and the frozen-test eval files. Stdlib only.
"""
import importlib.util
import json
import sys
from pathlib import Path

SITE = Path(__file__).resolve().parents[1]
OUT = SITE / 'content' / 'writing' / 'data'
REPO = Path(sys.argv[1]).resolve() if len(sys.argv) > 1 else SITE.parent / 'gowu-montezuma'
RUNS = REPO / 'runs'

spec = importlib.util.spec_from_file_location('brp', REPO / 'scripts' / 'build_research_page.py')
brp = importlib.util.module_from_spec(spec)
spec.loader.exec_module(brp)


def load(p: Path):
    return json.loads(p.read_text())


def thin(rows, n=220):
    """Keep every row where best score or rooms change, plus an even stride, so step curves stay exact."""
    if len(rows) <= n:
        return rows
    keep = {0, len(rows) - 1} | {i for i in range(1, len(rows)) if rows[i][1:3] != rows[i - 1][1:3]}
    keep |= set(range(0, len(rows), max(1, len(rows) // n)))
    return [rows[i] for i in sorted(keep)]


def curve(s, cap=None):
    """[frames in M, best score, rooms] from a build_research_page series."""
    rows = [[round(r[0] / 1e6, 2), r[1], r[2]] for r in s['rows']]
    if cap is not None:  # cut where the score is no longer real progress (treasure-room jewel loop)
        rows = [r for r in rows if r[1] <= cap]
    return thin(rows)


# ------------------------------------------------------------------ Nov 7: reproduction, LR-GoWU, GWRW
def nov7():
    fams = []
    fams.append({'id': 'gowu', 'label': 'GoWU (ours, restores)', 'group': 'restores', 'runs': [
        {'seed': f's{s}', 'pts': curve(brp.gowu_series(RUNS / 'big_v4_400m_20261027' / f'seed{s}'))} for s in (6, 7, 8, 9)]})
    fams.append({'id': 'trapfix', 'label': 'GoWU + trap fix', 'group': 'restores', 'runs': [
        {'seed': f's{s}', 'pts': curve(brp.gowu_series(RUNS / 'trapfix_400m_20261028' / f'seed{s}'), cap=75_000)} for s in (6, 7)]})
    lr = lambda d, cont=(): brp.lr_series(REPO / d, [REPO / c for c in cont])
    v2 = [lr('runs/lr_test2_20261027/a', ['runs/lr_v2_resume_20261028/a']), lr('runs/lr_test2_20261027/b', ['runs/lr_v2_resume_20261028/b'])]
    fams.append({'id': 'v1', 'label': 'LR-GoWU v1', 'group': 'noreset', 'runs': [
        {'seed': 'room', 'pts': curve(lr('runs/lr_test1c_20261027/a'))}, {'seed': 'cell', 'pts': curve(lr('runs/lr_test1c_20261027/b'))}]})
    fams.append({'id': 'v2', 'label': 'LR-GoWU v2', 'group': 'noreset', 'runs': [
        {'seed': s, 'pts': curve(v)} for s, v in zip(('0', '1'), v2)]})
    fams.append({'id': 'gwrw', 'label': 'GWRW (route walker)', 'group': 'noreset', 'runs': [
        {'seed': r, 'pts': curve(brp.gwrw_series(RUNS / 'gwrw_400m_20261103', f'gwrw_{r}'))} for r in 'ab']})

    # LR v2: where the frames go and how often the return policy arrives (seed 0 and 1)
    ret = []
    for s, v in zip(('0', '1'), v2):
        c = v['cols']
        i_f, i_s, i_sh = c.index('frames'), c.index('ret_success'), c.index('return_share')
        rows = [[round(r[i_f] / 1e6, 1), r[i_s], r[i_sh]] for r in v['rows'] if r[i_s] is not None]
        ret.append({'seed': s, 'pts': rows[:: max(1, len(rows) // 150)] + rows[-1:]})

    def lr_eval(d):
        e = next(x for x in load(REPO / d / 'eval.json') if x['cap_frames'] == 108000)
        return {'mean': e['mean'], 'n': e['n'], 'at2500': sum(x >= 2500 for x in e['scores'])}

    def gw_eval(d, p):
        e = load(RUNS / d / f'{p}_eval_eval.json')
        return {'mean': e['mean'], 'n': e['games'], 'at2500': sum(x >= 2500 for x in e['scores'])}

    tests = [
        {'name': 'LR-GoWU v2', 'seed': '0', **lr_eval('runs/lr_v2_resume_20261028/a')},
        {'name': 'LR-GoWU v2', 'seed': '1', **lr_eval('runs/lr_v2_resume_20261028/b')},
        {'name': 'LR v2, infinite lives', 'seed': '0', **lr_eval('runs/lr_v2_inflives_20261030/a')},
        {'name': 'LR v2, infinite lives', 'seed': '1', **lr_eval('runs/lr_v2_inflives_20261030/b')},
        {'name': 'GWRW', 'seed': 'a', **gw_eval('gwrw_400m_20261103', 'gwrw_a')},
        {'name': 'GWRW', 'seed': 'b', **gw_eval('gwrw_400m_20261103', 'gwrw_b')},
    ]
    paper = load(REPO / 'research' / 'lr_gowu' / 'registry.json')['paper']['points']
    return {'curves': fams, 'paper': [[p[0] / 1e6, p[1]] for p in paper], 'returns': ret, 'tests': tests}


# ------------------------------------------------------------------ Nov 21: the room-7 gate
def nov21():
    gm = load(REPO / 'research' / 'lr_gowu' / 'hub' / 'gate_metrics.json')['runs']
    trace = load(REPO / 'research' / 'lr_gowu' / 'gate' / 'trace.json')
    rows = [r for r in trace['rows'] if r['room'] == 7]
    t0 = rows[0]['t']
    crossing = [{'t': r['t'] - t0, 'x': r['x'], 'on': r['on'], 'a': r['a']} for r in rows]

    never = ['gwrw_a', 'gwrw_b', 'hr_a', 'deepa_a', 'deepa_b', 'deepb_b', 'fdp_a', 'fdp_b']
    dh = [sum(gm[k]['dhist'][i] for k in never) for i in range(40)]
    xh = [sum(gm[k]['xhist'][i] for k in never) for i in range(40)]
    n = sum(xh)
    reach = [round(sum(xh[i:]) / n, 5) for i in range(40)]  # share of room-7 games whose furthest x is >= 4i

    show = [('hr_b', 'GWRW-HR b'), ('deepb_a', 'HR deep (b cfg) r1'), ('deepb_b', 'HR deep (b cfg) r2'),
            ('life_a', 'HR one life r1'), ('life_b', 'HR one life r2'), ('hr_a', 'GWRW-HR a'),
            ('deepa_a', 'HR deep (a cfg) r1'), ('deepa_b', 'HR deep (a cfg) r2'),
            ('noext_a', 'HR no reward r1'), ('noext_b', 'HR no reward r2'),
            ('gwrw_a', 'GWRW a'), ('gwrw_b', 'GWRW b')]
    gate = [{'id': k, 'label': lab, 'first': {a: round(b, 1) for a, b in gm[k]['first'].items()},
             'tot': gm[k]['tot'],
             'pts': [[s['f'], round(s['past'], 4), round(s['mu_past'], 4), round(s['score'])] for s in gm[k]['series']]}
            for k, lab in show]

    def ev(d, p):
        e = load(RUNS / d / f'{p}_eval_eval.json')
        eps = [json.loads(l) for l in (RUNS / d / f'{p}_eval_episodes.jsonl').read_text().splitlines() if l.strip()]
        gone = lambda x: bool({12, 13, 14, 21, 22, 23} & set(x.get('diag_rooms') or [])) or 48 <= (x.get('diag_r7_xmax') or 0) < 144
        return {'past': sum(map(gone, eps)), 'r7': sum(7 in (x.get('diag_rooms') or []) for x in eps),'mean': round(e['mean']), 'max': e['max'], 'n': e['games'], 'frames': round(e['train_frames'] / 1e6),
                'over2500': sum(x > 2500 for x in e['scores'])}

    tests = [
        {'name': 'GWRW a', **ev('gwrw_400m_20261103', 'gwrw_a')},
        {'name': 'GWRW b', **ev('gwrw_400m_20261103', 'gwrw_b')},
        {'name': 'GWRW-HR a', **ev('gwrw_hr_400m_eval_20261116', 'gwrw_a')},
        {'name': 'GWRW-HR b', **ev('gwrw_hr_400m_eval_20261116', 'gwrw_b')},
        {'name': 'GWRW-HR a', **ev('gwrw_hr_600m_eval_20261116', 'gwrw_a')},
        {'name': 'GWRW-HR b', **ev('gwrw_hr_600m_eval_20261116', 'gwrw_b')},
    ]
    return {'crossing': crossing, 'deaths': dh, 'reach': reach, 'n_games': n, 'n_deaths': sum(dh), 'gate': gate, 'tests': tests}


if __name__ == '__main__':
    for name, fn in (('montezuma-nov7', nov7), ('montezuma-nov21', nov21)):
        d = fn()
        (OUT / f'{name}.json').write_text(json.dumps(d, separators=(',', ':')))
        print(name, f"{(OUT / f'{name}.json').stat().st_size / 1e3:.0f} KB")
