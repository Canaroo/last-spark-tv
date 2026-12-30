"""Sculpts every picture in the game into art/. Run: python3 tools/assets.py [name-filter]"""
import os, sys, tempfile
from multiprocessing import Pool
from paper import *
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); OUT = f'{ROOT}/art'
def mir(s): return s + f'<g transform="matrix(-1 0 0 1 200 0)">{s}</g>'
L = Layer; INK = '#241a2b'; WHITE = '#fbf3df'
def el(x, y, a, b, t=''): return f'<ellipse cx="{x}" cy="{y}" rx="{a}" ry="{b}" {t}/>'
def line(d, w): return f'<path d="{d}" fill="none" stroke="#fff" stroke-width="{w}"/>'

def eyes(mood, x=68, y=98, r=15, lid='#000000', gap=0):
    if mood == 'out': return [L(mir(line(f'M{x-r} {y}Q{x} {y+r} {x+r} {y}', 6)), INK, 3, 4, False)]
    if mood in FEELINGS:
        k, pr, dx, dy = dict(joy=(1.25, .8, 0, -1), sad=(1.12, .62, 0, 5), angry=(1.05, .5, 3, 3))[mood]
        e = [L(mir(el(x, y, r * k, r * 1.1 * k)), WHITE, 6, 12, False, 1.5), L(mir(el(x + dx, y + dy, r * pr, r * pr * 1.08)), INK, 3, 6, False),
             L(''.join(el(c - r * .25, y + dy - r * .3, r * .24, r * .24) + (el(c + r * .3, y + dy + r * .3, r * .14, r * .14) if mood != 'angry' else '') for c in (x + dx, 200 - x - dx)), '#ffffff', 1, 3, False)]
        return e + brows(mood, x, y, r)
    k = 1.18 if mood == 'worried' else 1
    e = [L(mir(el(x, y, r * k, r * 1.1 * k)), WHITE, 6, 12, False, 1.5),
         L(el(x + 3, y + (3 if mood == 'happy' else -2), r * .6 / (k * k), r * .66 / (k * k)) + el(200 - x + 3, y + (3 if mood == 'happy' else -2), r * .6 / (k * k), r * .66 / (k * k)), INK, 3, 6, False),
         L(el(x, y - 2, 2.8, 2.8) + el(200 - x, y - 2, 2.8, 2.8), '#ffffff', 1, 3, False)]
    if mood == 'worried': e.append(L(mir(line(f'M{x-r-3} {y-r*1.1-3}L{x+r-3} {y-r*1.6-8}', 7)), INK, 5, 5, False, 1.5))
    return e
FEELINGS = ('joy', 'sad', 'angry')
def brows(mood, x=68, y=98, r=15):
    if mood == 'joy': return [L(mir(line(f'M{x-r} {y-r*1.7}Q{x} {y-r*2.5} {x+r} {y-r*1.7}', 6)), INK, 5, 5, False, 1.5)]
    if mood == 'angry': return [L(mir(f'<path d="M{x-r*1.5} {y-r*1.75}L{x+r*1.35} {y-r*.75}L{x+r*1.2} {y-r*.05}L{x-r*1.6} {y-r*1.05}Z" stroke="#fff" stroke-width="3" stroke-linejoin="round"/>'), INK, 8, 7, False, 2)]
    return [L(mir(line(f'M{x-r*1.3} {y-r*1.05}L{x+r*.9} {y-r*2.05}', 8)), INK, 6, 5, False, 1.5),
            L(mir(f'<path d="M{x-r*.7} {y+r*.8}Q{x-r*1.5} {y+r*2.4} {x-r*.7} {y+r*2.7}Q{x+r*.1} {y+r*2.4} {x-r*.7} {y+r*.8}Z"/>'), '#5cb8ea', 9, 8, False, 2)]
def mouth(mood, y=168, w=16):
    if mood == 'joy':
        a, h = w * 1.25, min(w * 1.5, 25); return [L(f'<path d="M{100-a} {y-9}Q100 {y-3} {100+a} {y-9}Q{100+a*.8} {y+h} 100 {y+h}Q{100-a*.8} {y+h} {100-a} {y-9}Z"/>', '#6d1623', 2, 6, False), L(el(100, y + h * .62, a * .5, h * .26), '#f0787c', 3, 5, False)]
    if mood == 'sad': return [L(line(f'M{100-w} {y+9}Q100 {y-17} {100+w} {y+9}', 7), INK, 3, 4, False)]
    if mood == 'angry':
        a = w * 1.1; return [L(f'<rect x="{100-a-3}" y="{y-10}" width="{a*2+6}" height="19" rx="7"/>', INK, 2, 4, False), L(''.join(f'<rect x="{100-a+i*a/2+1}" y="{y-6}" width="{a/2-2}" height="11" rx="2"/>' for i in range(4)), '#ffffff', 2, 3, False)]
    if mood == 'happy': return [L(f'<path d="M{100-w} {y-5}Q100 {y+w*1.35} {100+w} {y-5}Q100 {y+3} {100-w} {y-5}Z"/>', '#7a1f2b', 2, 6, False)]
    if mood == 'worried': return [L(line(f'M{100-w*.7} {y+5}Q100 {y-9} {100+w*.7} {y+5}', 5.5), INK, 2, 4, False)]
    return [L(el(100, y, 5, 6), INK, 2, 4, False)]
HEAD = lambda c, a=74, b=70, y=110: L(el(100, y, a, b), c, 30, 58, cast=3)

def fox(m): return [L(mir('<path d="M30 18Q22 60 40 100L92 62Q60 44 30 18Z"/>'), '#d8551f', 14, 16), L(mir('<path d="M42 44Q40 66 48 82L72 64Z"/>'), INK, 3, 8),
    L('<path d="M100 48C150 48 178 82 172 112C166 140 126 186 100 186S34 140 28 112C22 82 50 48 100 48Z"/>', '#e2621f', 30, 60, cast=3),
    L(mir('<path d="M27 108C44 104 74 118 92 146L101 187C70 184 28 138 27 108Z"/>'), WHITE, 7, 14, cast=1.5),
    *eyes(m, 68, 98), L(el(100, 143, 15, 11), INK, 12, 11, False, 2), *mouth(m, 166, 12)]
def frog(m): return [L(mir(el(58, 58, 31, 32)), '#5f9e34', 22, 26), L(el(100, 118, 84, 62), '#6cae3a', 30, 56, cast=3), L(el(100, 146, 56, 28), '#c3d870', 8, 22, cast=1),
    *eyes(m, 58, 54, 18), L(mir(el(90, 112, 3.5, 3)), INK, 1, 3, False), L(mir(el(34, 124, 11, 8)), '#e98a6b', 3, 8), *mouth(m, 146, 30)]
def rabbit(m): return [L(mir('<path d="M62 84C34 60 34 8 54 4C76 4 90 44 88 78Z"/>'), '#e58aa0', 16, 18), L(mir('<path d="M66 70C50 50 48 24 56 20C68 24 76 48 78 70Z"/>'), '#fbdcd8', 3, 9),
    HEAD('#ec98ab', 66, 62, 124), L(mir(el(84, 152, 20, 16)), '#fbe6e0', 10, 16, cast=1.5), *eyes(m, 70, 114),
    L('<path d="M88 136Q100 130 112 136L100 149Z"/>', '#b63a55', 6, 8, False, 1.5), L('<path d="M91 162H109V180Q100 184 91 180Z"/>', WHITE, 4, 6, False, 1), *(mouth(m, 172, 11) if m != 'happy' else [])]
def owl(m): return [L(mir('<path d="M34 34Q30 62 40 90L88 58Q58 54 34 34Z"/>'), '#5b3f7d', 14, 16), L('<path d="M100 50C152 46 174 84 172 118C170 160 136 184 100 184S30 160 28 118C26 84 48 46 100 50Z"/>', '#7553a0', 28, 56, cast=3),
    L(mir(el(68, 104, 34, 35)), '#e3c98d', 8, 16, cast=2), *eyes(m, 68, 104, 19), L('<path d="M86 116Q100 108 114 116Q112 138 100 148Q88 138 86 116Z"/>', '#eda222', 16, 13, False, 2.5),
    L(''.join(f'<path d="M{x-9} {y}H{x+9}Q{x} {y+17} {x-9} {y}Z"/>' for x, y in [(80, 156), (100, 160), (120, 156), (90, 170), (110, 170)]), '#cdb3e0', 4, 6, cast=1)]
def elephant(m): return [L(mir('<path d="M50 60C12 40 0 76 6 112C12 146 44 150 56 128Z"/>'), '#4d86a5', 16, 22), L(mir('<path d="M42 78C22 68 16 86 20 110C24 128 40 130 46 118Z"/>'), '#e9a9a4', 4, 10),
    HEAD('#5f9bb9', 60, 58, 96), *eyes(m, 74, 90, 13), L(mir('<path d="M72 136Q58 146 54 166Q70 168 84 148Z"/>'), WHITE, 8, 9, False, 2),
    L('<path d="M80 108Q100 98 120 108Q122 146 116 168Q112 192 92 190Q80 186 84 176Q96 180 97 164Q84 140 80 108Z"/>', '#6fadc9', 22, 18, cast=3), L(line('M88 126Q100 131 113 126M89 142Q100 147 113 142M94 157Q103 161 111 157', 3.4), '#41728c', -2, 3, False)]
def lion(m):
    import math
    mane = ''.join(f'<path transform="rotate({a} 100 104)" d="M80 60Q84 10 104 6Q122 22 120 60Z"/>' for a in range(0, 360, 30))
    return [L(mane, '#a8481c', 13, 14), HEAD('#efb233', 58, 56, 106), L(mir(el(60, 62, 14, 14)), '#efb233', 9, 12, cast=1.5), L(mir(el(86, 138, 19, 15)), '#fbe9bd', 9, 14, cast=1.5),
    *eyes(m, 74, 98, 14), L('<path d="M85 118H115Q112 132 100 135Q88 132 85 118Z"/>', '#6d2b22', 8, 9, False, 1.5), *mouth(m, 154, 12)]
def bear(m): return [L(mir(el(44, 56, 27, 27)), '#7c4a2b', 16, 22), L(mir(el(45, 57, 14, 14)), '#d39c72', 3, 9), HEAD('#8f5732', 74, 70, 112), L(el(100, 140, 36, 30), '#e2b98d', 16, 24, cast=2),
    *eyes(m, 68, 98, 13), L(el(100, 126, 15, 10), INK, 9, 10, False, 1.5), *mouth(m, 150, 13)]
def cow(m): return [L(mir('<path d="M58 54Q34 40 40 14Q62 22 78 46Z"/>'), '#d9b36a', 12, 12), L(mir('<path d="M46 74Q16 58 8 80Q18 108 48 100Z"/>'), '#2f2a35', 12, 15),
    L('<path d="M100 42C146 42 160 74 154 112C150 156 132 178 100 178S50 156 46 112C40 74 54 42 100 42Z"/>', '#f3ead6', 28, 52, cast=3), L('<path d="M46 108C40 72 54 46 84 43C96 70 92 108 72 128C58 130 50 122 46 108Z"/>', '#2f2a35', 3, 12),
    L(el(100, 152, 46, 31), '#eb9c9a', 16, 24, cast=2), *eyes(m, 73, 92, 14), L(mir(el(82, 142, 6, 7)), '#8c3b47', -2, 5, False), *mouth(m, 164, 14)]
def panda(m): return [L(mir(el(42, 52, 27, 27)), '#2f2a35', 16, 22), HEAD('#f6eedd', 76, 70, 112), L(mir(el(66, 102, 25, 29, 'transform="rotate(28 66 102)"')), '#2f2a35', 6, 14, cast=1),
    *([L(mir(line('M56 98Q69 111 82 98', 6)), WHITE, 3, 4, False)] if m == 'out' else eyes(m, 69, 100, 13)), L(el(100, 130, 14, 9), INK, 9, 9, False, 1.5), *mouth(m, 154, 13)]
def pig(m): return [L(mir('<path d="M36 78Q14 40 26 22Q66 24 84 58Z"/>'), '#d9687f', 14, 16), L(mir('<path d="M42 66Q30 46 35 36Q56 40 68 56Z"/>'), '#f7b3bb', 3, 8), HEAD('#f08fa0', 76, 70, 114),
    *eyes(m, 62, 94, 14), L(el(100, 128, 33, 24), '#f9b7be', 18, 16, cast=3), L(mir(el(88, 128, 6, 9)), '#8c3b47', -3, 5, False), *mouth(m, 166, 14)]
def tiger(m): return [L(mir(el(44, 52, 24, 24)), '#e98a1c', 14, 20), L(mir(el(45, 53, 12, 12)), WHITE, 3, 8), HEAD('#f39a26', 76, 70, 112), L(mir(el(84, 146, 27, 22)), WHITE, 10, 18, cast=1.5),
    L('<path d="M90 42H110L104 74H96Z"/>' + mir('<path d="M62 50L78 44L80 68ZM24 104L52 112L25 120ZM29 130L56 132L36 146Z"/>'), INK, 4, 6, cast=1), *eyes(m, 66, 98, 14), L('<path d="M86 124H114Q111 137 100 140Q89 137 86 124Z"/>', '#b63a55', 8, 8, False, 1.5), *mouth(m, 160, 13)]
def penguin(m): return [L('<path d="M100 26C156 26 180 72 176 122C172 166 140 188 100 188S28 166 24 122C20 72 44 26 100 26Z"/>', '#2d4a66', 28, 54, cast=3),
    L('<path d="M100 78C116 52 160 58 160 106C160 150 132 176 100 176S40 150 40 106C40 58 84 52 100 78Z"/>', '#f6eedd', 8, 20, cast=2), *eyes(m, 70, 104, 14), L(mir(el(54, 136, 12, 8)), '#f2a59a', 3, 8), L('<path d="M78 124Q100 108 122 124Q114 144 100 148Q86 144 78 124Z"/>', '#f29a1f', 16, 12, False, 2.5), *mouth(m, 162, 10)]
def monkey(m): return [L(mir(el(24, 104, 23, 26)), '#7a4a30', 14, 20), L(mir(el(25, 105, 12, 14)), '#eab98c', 3, 8), HEAD('#8a5638', 72, 74, 106), L('<path d="M86 20Q100 2 118 14Q108 20 112 42H88Z"/>', '#7a4a30', 9, 9, cast=1),
    L('<path d="M100 74C118 56 152 66 150 98C150 112 146 118 152 138C152 168 126 180 100 180S48 168 48 138C54 118 50 112 50 98C48 66 82 56 100 74Z"/>', '#f0c79c', 9, 20, cast=2), *eyes(m, 74, 98, 14), L(mir(el(93, 126, 4, 3)), '#7a4a30', -2, 3, False), *mouth(m, 152, 24)]
def shark(m): return [L('<path d="M84 60Q92 14 126 4Q116 34 122 62Z"/>', '#4f7288', 12, 14), L(mir('<path d="M40 120Q8 118 2 150Q24 156 50 146Z"/>'), '#4f7288', 11, 14), HEAD('#64899f', 72, 72, 114),
    L('<path d="M36 136Q100 104 164 136Q152 184 100 186Q48 184 36 136Z"/>', '#f1efe6', 6, 16, cast=1.5), *eyes(m, 64, 98, 14), L(mir(el(92, 118, 3.5, 3)), INK, 1, 3, False), L('<path d="M54 146Q100 128 146 146Q136 174 100 176Q64 174 54 146Z"/>', '#7d2232', 3, 8, False),
    L(''.join(f'<path d="M{x} {y}h17l-8.5 15Z"/>' for x, y in [(60, 142), (77, 138), (106, 138), (123, 142)]) + '<path d="M91.500 137h17l-8.500 15Z"/>', '#ffffff', 4, 5, False, 1)]
def dragon(m): return [L(mir('<path d="M60 60Q30 42 26 4Q56 14 84 48Z"/>'), '#f0b83a', 12, 12), L(mir('<path d="M36 92L4 74L14 104L0 124L24 128L18 150L46 142Z"/>'), '#d9531e', 9, 12), HEAD('#2f9c86', 70, 66, 106),
    L('<path d="M100 26L112 48L100 74L88 48Z"/>', '#f0b83a', 8, 9, cast=1.5), *eyes(m, 68, 92, 15), L(el(100, 146, 48, 32), '#5cc0a4', 18, 24, cast=3), L(mir(el(82, 134, 6, 5)), '#1d5c50', -2, 5, False), *mouth(m, 156, 22),
    *([L(mir('<path d="M70 156h12l-6 14Z"/>'), '#ffffff', 4, 4, False, 1)] if m != 'out' else [])]
def chicken(m): return [L('<path d="M66 56Q54 22 78 24Q84 2 102 14Q122 0 126 24Q148 22 134 56Z"/>', '#d3321f', 13, 14), L('<path d="M100 42C146 42 172 78 170 118C168 160 138 188 100 188S32 160 30 118C28 78 54 42 100 42Z"/>', '#fbf0d6', 28, 54, cast=3),
    L(mir(el(46, 132, 13, 9)), '#f2a59a', 3, 8), L('<path d="M100 138Q122 144 114 168Q100 184 86 168Q78 144 100 138Z"/>', '#d3321f', 10, 11, cast=1.5), *eyes(m, 68, 100, 15), L('<path d="M78 120Q100 100 122 120L100 146Z"/>', '#f29a1f', 18, 13, False, 2.5), *(mouth(m, 172, 8) if m in ('joy', 'sad') else [])]
ANIMALS = dict(panda=panda, pig=pig, tiger=tiger, penguin=penguin, monkey=monkey, shark=shark, dragon=dragon, chicken=chicken, fox=fox, frog=frog, owl=owl, lion=lion, rabbit=rabbit, elephant=elephant, bear=bear, cow=cow)

def flamey(i, big):
    """Three hand-cut flame poses. Tissue layers from red out to pale yellow in."""
    outer = ['M104 6C112 44 172 66 168 124C166 160 136 178 100 178S32 160 32 118C32 86 58 78 60 44C78 54 84 68 86 82C98 66 108 40 104 6Z',
             'M88 4C104 36 100 52 122 66C126 50 140 42 142 30C158 60 172 90 168 126C164 160 136 178 100 178S30 160 32 122C34 84 84 62 88 4Z',
             'M116 8C112 44 142 60 156 84C172 112 168 178 100 178S26 158 32 112C36 90 50 84 44 54C62 62 74 76 78 90C100 74 118 48 116 8Z'][i]
    mid = ['M106 60C112 88 146 98 142 134C140 160 122 172 100 172S56 160 56 132C56 110 76 104 78 82C88 90 94 98 94 106C104 96 108 80 106 60Z',
           'M94 58C100 82 116 86 120 98C126 92 130 86 130 80C142 100 146 116 142 136C138 160 122 172 100 172S54 158 58 130C62 106 94 96 94 58Z',
           'M112 62C108 86 134 100 140 122C146 150 128 172 100 172S52 160 56 130C58 116 68 110 66 94C78 100 84 110 86 116C102 106 114 86 112 62Z'][i]
    inn = ['M104 104C108 122 126 128 122 148C120 162 110 168 98 168S78 160 78 146C78 130 98 124 104 104Z', 'M96 102C98 118 124 128 120 148C118 162 110 168 98 168S76 160 78 144C80 128 94 120 96 102Z', 'M108 106C106 124 124 132 120 150C118 162 108 168 98 168S76 158 80 142C84 130 104 124 108 106Z'][i]
    return [L(f'<path d="{outer}"/>', '#d63a1c', 12, 22), L(f'<path d="{mid}"/>', '#f08a1d', 10, 18, cast=3), L(f'<path d="{inn}"/>', '#ffe07a', 9, 14, cast=2.5)]
STAR = '<path d="M100 14Q112 74 134 66Q126 88 186 100Q126 112 134 134Q112 126 100 186Q88 126 66 134Q74 112 14 100Q74 88 66 66Q88 74 100 14Z"/>'

def jobs():
    J = {}
    for k, (n, f) in enumerate(ANIMALS.items()):
        for m in ('happy', 'worried', 'out'):
            J[f'{n}-{m}'] = (f(m), *((200, 200) if m == 'out' else (400, 400)), dict(box='-4 -4 210 210', seed=20 + k, strip=32 if m == 'out' else 64, dark=.3 if m == 'out' else 0, wear=.55))
        for m in FEELINGS: J[f'{n}-{m}'] = (f(m), 320, 320, dict(box='-4 -4 210 210', seed=20 + k, strip=52, wear=.55))
    # Stick-on parts for masks people make themselves, and the sheet every ghost wears
    for n, l in dict(happy=eyes('happy'), worried=eyes('worried'), out=eyes('out'), brows=eyes('worried')[-1:],
                     lids=[L(mir(el(68, 98, 22, 17)), '#f3e2c0', 7, 14, cast=2), *eyes('out', 68, 96, 12)],
                     joy=eyes('joy'), sad=eyes('sad'), angry=eyes('angry'), frown=brows('angry'), tears=brows('sad'), blush=[L(mir(el(46, 128, 15, 11)), '#f0788a', 5, 9)] + brows('joy')).items():
        J[f'eyes-{n}'] = (l, 400, 400, dict(box='-4 -4 210 210', seed=90, strip=50, wear=.2, relief=.8))
    J['ghost'] = ([L('<path d="M100 6C154 6 170 52 170 92C184 84 200 92 202 108C194 118 178 122 172 126C172 152 176 176 184 198Q164 204 154 186Q138 212 122 190Q104 214 86 190Q68 212 52 188Q38 206 18 198C26 176 28 152 28 126C22 122 6 118 -2 108C0 92 16 84 30 92C30 52 46 6 100 6Z"/>', '#dfe9ee', 16, 30)], 400, 400, dict(box='-8 -4 216 216', seed=91, strip=72, wear=.5, lump=3))
    for i in range(3):
        J[f'_fire{i}'] = (flamey(i, 1), 400, 400, dict(box='10 0 184 184', seed=60 + i, strip=58, shadow=False, wear=.3))
        J[f'_wick{i}'] = (flamey(i, 0), 160, 160, dict(box='10 0 184 184', seed=70 + i, strip=40, shadow=False, wear=0, relief=.6, lump=1))
    J['logs'] = ([L(line('M44 74L256 34', 34), '#5a3a28', 16, 17), L(line('M44 34L256 74', 34), '#7b4f32', 16, 17, cast=4), L(el(48, 35, 11, 14), '#dcb27c', 2, 8), L(el(48, 35, 5, 7), '#a87446', 1, 4),
        L(el(26, 88, 20, 13) + el(276, 90, 19, 13) + el(150, 94, 26, 13) + el(88, 96, 20, 11) + el(212, 97, 20, 11), '#8d8a86', 13, 14, cast=3)], 300, 116, dict(seed=5, strip=34))
    J['candle'] = ([L('<path d="M18 30Q32 24 46 30V96H18Z"/>', '#f4e3b8', 9, 13), L('<path d="M18 30Q32 24 46 30V44Q41 58 38 42Q32 40 29 52Q23 60 18 40Z"/>', WHITE, 5, 7, cast=1), L(line('M32 30V20', 3.4), INK, 2, 2, False), L(el(32, 98, 27, 9), '#3d7f86', 7, 8, cast=2)], 216, 354, dict(box='0 0 72 118', seed=8, strip=60, wear=.3, relief=.8))
    J['smoke'] = ([L(line('M34 60C14 46 52 36 32 22C22 12 34 6 42 8', 8), '#b9b4b0', 5, 5)], 160, 160, dict(box='0 0 64 64', seed=8, strip=14, wear=0, shadow=False, relief=.6, lump=1))
    J['spray'] = ([L('<path d="M28 74Q28 56 44 54H76Q92 56 92 74V188Q60 198 28 188Z"/>', '#3b8d94', 16, 20), L('<path d="M28 96H92V150H28Z"/>', '#f3ead6', 4, 8, cast=1), L('<path d="M46 34H74V56H46Z"/>', '#d63a1c', 10, 12), L(el(74, 42, 5, 5), INK, 1, 3, False),
        L('<path d="M60 102C72 102 76 111 76 122V144L68 138L60 144L52 138L44 144V122C44 111 48 102 60 102Z"/>', '#7553a0', 4, 7, cast=1), L(el(54, 120, 3.4, 4) + el(66, 120, 3.4, 4), WHITE, 1, 3, False), L(line('M34 104L86 142', 6), '#d63a1c', 4, 5, cast=1)], 240, 400, dict(box='0 0 120 200', seed=9, strip=50, wear=.3))
    J['puff'] = ([L(''.join(el(*c) for c in [(70, 110, 48, 40), (130, 108, 50, 42), (100, 76, 46, 42), (100, 128, 60, 36), (60, 84, 30, 28), (146, 78, 28, 26)]), '#e4f0e6', 14, 26)], 240, 240, dict(box='0 0 200 200', seed=12, strip=40, wear=.3, lump=3))
    J['crown'] = ([L('<path d="M24 104L12 26L58 62L100 10L142 62L188 26L176 104Q100 122 24 104Z"/>', '#eeb02a', 11, 14), L(el(100, 74, 11, 13) + el(56, 84, 8, 9) + el(144, 84, 8, 9), '#c93a22', 7, 9, False, 2)], 200, 124, dict(seed=3, strip=34, wear=.4))
    J['spark'] = ([L(STAR, '#f2ab1e', 14, 18)], 120, 120, dict(box='0 0 200 200', seed=6, strip=24, wear=.35))
    # Everyone's match: whole, then burnt
    J['match'] = ([L(line('M30 150L34 48', 15), '#e8c58c', 6, 9), L('<path d="M33 8C48 10 52 32 47 46Q34 58 21 46C16 30 20 10 33 8Z"/>', '#d63a1c', 9, 12, cast=2)], 80, 200, dict(box='0 0 64 160', seed=31, strip=30, wear=.3, lump=1))
    J['burnt'] = ([L('<path d="M22 150L27 96Q22 72 36 58L46 40L52 46L46 66Q40 84 41 100L38 152Z"/>', '#4a3a36', 6, 9), L('<path d="M22 150L25 112L40 110L38 152Z"/>', '#cda878', 6, 9), L(el(49, 38, 9, 11), '#2b2329', 6, 8)], 80, 200, dict(box='0 0 64 160', seed=32, strip=30, wear=.3, lump=1))
    # Duels: a burnt log to fly past, the silliest bomb there is, its duck, snips, marshmallows, a floor tile and the hat of shame
    J['post'] = ([L('<path d="M22 14Q80 4 138 14L142 640H18Z"/>', '#5a3a2c', 22, 40), L('<path d="M22 20Q80 10 138 20L140 110Q118 78 104 118Q84 70 66 122Q46 82 20 112Z"/>', '#2b2329', 6, 14, cast=1), L(line('M50 170Q42 330 52 600M108 190Q118 360 106 610M80 240V420', 7), '#3d261d', 3, 5, False), L(el(80, 18, 58, 13), '#d9853a', 6, 9), L(el(80, 18, 34, 7), '#8d4a22', 2, 5, False)], 160, 640, dict(seed=33, strip=60, wear=.25))
    J['bomb'] = ([L('<path d="M36 96H264V214Q150 228 36 214Z"/>', '#c4291a', 26, 40), L('<path d="M36 128H264V146H36ZM36 176H264V194H36Z"/>', '#a51f13', 5, 8, cast=1), L('<path d="M84 90H112V220H84ZM190 90H218V220H190Z"/>', '#b9b4b0', 7, 9, cast=2), L('<path d="M70 104L128 86L134 104L76 124Z"/>', '#d8d2c6', 4, 5, cast=1), L(el(150, 74, 56, 56), '#f0b83a', 16, 24, cast=3), L(el(150, 76, 42, 42), WHITE, 5, 12), L(mir('').replace('200', '300') + el(108, 28, 17, 13, 'transform="rotate(-32 108 28)"') + el(192, 28, 17, 13, 'transform="rotate(32 192 28)"'), '#b9b4b0', 9, 11, cast=2), L(line('M150 76V48M150 76L170 86', 6), INK, 3, 4, False), L(line('M150 40V44M150 108V112M114 76H118M182 76H186', 5), INK, 1, 3, False)], 300, 232, dict(seed=35, strip=44, wear=.3))
    J['duck'] = ([L('<path d="M18 104Q8 78 26 82Q46 92 62 84Q44 62 58 38Q78 14 104 28Q126 46 112 78Q136 84 140 112Q140 146 92 150Q34 152 18 104Z"/>', '#ffc93c', 20, 32), L('<path d="M112 50Q140 44 146 56Q140 70 112 66Z"/>', '#e0702a', 8, 9, cast=2), L('<path d="M52 104Q84 90 104 112Q92 134 66 128Q54 122 52 104Z"/>', '#eeb02a', 7, 11, cast=1), L(el(94, 48, 8, 9), INK, 3, 5, False), L(el(96, 45, 2.6, 2.6), '#ffffff', 1, 2, False)], 160, 160, dict(seed=36, strip=34, wear=.25))
    J['snips'] = ([L(line('M84 78L30 8M76 78L130 8', 17), '#c9c5bf', 9, 10), L(el(80, 78, 11, 11), INK, 6, 8, cast=1), L(line('M74 86Q40 100 34 130Q38 154 58 146Q76 130 82 96M86 86Q120 100 126 130Q122 154 102 146Q84 130 78 96', 13), '#3d7f86', 9, 10, cast=2)], 160, 160, dict(seed=37, strip=26, wear=.2))
    for n, (c, top, more) in dict(pink=('#fff1ea', '#f7a3b6', [L('<path d="M20 66Q80 82 140 66V84Q80 100 20 84ZM22 104Q80 120 138 104V120Q80 136 22 120Z"/>', '#e8708c', 3, 6)]), mint=('#a9e3c8', '#d4f5e4', []), raw=('#fff6ea', '#fffaf2', []), gold=('#f3c069', '#f9d892', []), brown=('#a9602c', '#c98246', []), burnt=('#33272c', '#4d3b3f', [L(line('M44 74L62 96L52 118M104 80L92 100L108 122', 6), '#e07a2a', 2, 4, False)])).items():
        J[f'mallow-{n}'] = ([L('<path d="M14 46Q12 18 80 18T146 46L142 118Q138 144 80 144T18 118Z"/>', c, 20, 32), *more, L(el(80, 46, 62, 25), top, 5, 12)], 160, 160, dict(seed=40, strip=52, wear=.12, lump=2))
    J['tile'] = ([L('<path d="M10 12Q100 4 190 11Q197 100 189 188Q100 196 11 189Q3 100 10 12Z"/>', '#c99a5e', 12, 18), L(line('M14 72Q100 66 188 73M12 130Q100 124 189 131', 5), '#8a5f35', 2, 4, False)], 200, 200, dict(seed=43, strip=52, wear=.25))
    J['hat'] = ([L('<path d="M100 4L172 178Q100 206 28 178Z"/>', '#fbf3df', 18, 34), L('<path d="M56 112L144 112L158 146Q100 166 42 146Z"/>', '#c4291a', 3, 8), L(el(100, 14, 17, 16), '#e0702a', 10, 13, cast=2)], 200, 200, dict(seed=44, strip=46, wear=.4))
    J['wing'] = ([L('<path d="M150 20Q90 0 30 40Q6 58 14 74Q34 70 44 78Q38 90 50 98Q70 90 80 98Q80 112 96 114Q140 104 154 60Z"/>', '#fbf3df', 10, 16), L(line('M140 46Q90 42 40 66M140 62Q100 66 66 88', 4), '#cdbfa5', 2, 4, False)], 160, 120, dict(seed=45, strip=30, wear=.7))
    J['token'] = J['spark']   # a spark on the move gets the ink line; embers and glitter don't
    J['paper'] = ([L('<rect width="800" height="800"/>', '#ecd9b0', 0, 1)], 800, 800, dict(strip=110, wear=.6, relief=.7, shadow=False, tile=True, seed=14))
    # Dice: a slightly wonky cube seen from just above. The symbol is drawn flat on top by the game.
    for k, (face, lid) in dict(keep=('#ffc93c', '#ffe08a'), send=('#2467b5', '#5a93d3'), fire=('#cc2f1d', '#ea6a4c'), back=('#33253f', '#5b4a69'), wild=('#66319a', '#9565c4')).items():
        J[f'die-{k}'] = ([L('<path d="M34 16Q100 8 168 15Q178 18 184 44L182 70H18L17 44Q22 20 34 16Z"/>', lid, 7, 12), L('<path d="M22 42Q100 34 178 43Q188 45 187 58Q191 116 185 172Q184 186 170 187Q100 193 32 187Q17 186 16 172Q10 112 14 56Q14 44 22 42Z"/>', face, 9, 15, cast=2)],
            200, 200, dict(seed=20 + len(k) * 3, strip=62, wear=.18, relief=.8, lump=1.4))
    J['grain'] = ([L('<rect width="400" height="400"/>', '#f4efe6', 0, 1)], 400, 400, dict(strip=90, wear=0, relief=.9, shadow=False, tile=True, seed=15))
    J.update(scenery()); return J

# Ink: a brushed charcoal line round the things you play with, so they stand off whatever is behind them. Scenery never
# gets one. Width is a share of the picture; it swells and thins by about a fifth, and its edge is a little rough.
INKED = {**{n: .025 for n in ANIMALS}, 'ghost': .025, 'die': .027, 'token': .03, 'match': .045, 'burnt': .045, 'post': .04, 'bomb': .02, 'duck': .035, 'snips': .035, 'mallow': .035, 'tile': .02, 'hat': .025, 'wing': .035}
def ink(im, share, seed):
    from scipy.ndimage import gaussian_filter, distance_transform_edt as edt
    a = np.asarray(im, float) / 255; n = im.width; r = np.random.default_rng(seed); m = a[..., 3] > .6
    wob = lambda q: (lambda g: g / g.std())(gaussian_filter(r.normal(size=m.shape), n * q))
    off = np.where(m, .5 - edt(m), edt(~m) - .5); w = n * share * (1 + .2 * np.clip(wob(.03), -1.6, 1.6)); rough = n * .0022 * wob(.005)
    k = (np.clip(w * .6 + rough - off + .5, 0, 1) * np.clip(off + w * .4 + .5, 0, 1))[..., None]
    A = k + a[..., 3:] * (1 - k); c = (np.array([43, 32, 48]) / 255 * k + a[..., :3] * a[..., 3:] * (1 - k)) / np.maximum(A, 1e-4)
    return Image.fromarray((np.clip(np.dstack([c, A]), 0, 1) * 255).astype('uint8'))
# The same line round the four edges of a square, for the cubes you flick
def frame():
    from scipy.ndimage import gaussian_filter
    r = np.random.default_rng(12); N = 260; y, x = np.mgrid[0:N, 0:N] + .5; g = lambda q: (lambda v: v / v.std())(gaussian_filter(r.normal(size=(N, N)), q, mode='wrap'))
    R = 26; q = np.abs(np.stack([x, y]) - N / 2) - (N / 2 - R); d = R - (np.hypot(*np.maximum(q, 0)) + np.minimum(q.max(0), 0))
    k = np.clip(N * .026 * (1 + .22 * np.clip(g(9), -1.6, 1.6)) + .5 * g(1.6) - d + .5, 0, 1)
    Image.fromarray(np.dstack([np.full((N, N), v) for v in (43, 32, 48)] + [k * 255]).astype('uint8')).save(f'{OUT}/frame.webp', quality=88, method=6)

# Torn paper: a flat parchment middle, with fibres only along the rip.
def torn():
    from scipy.ndimage import gaussian_filter, distance_transform_edt as edt
    r = np.random.default_rng(9); P = np.array([255, 250, 240.])
    def finish(inside):
        d = edt(inside); h, w = inside.shape; fuzz = gaussian_filter(r.normal(size=(h, w)), 1.1, mode='wrap'); fuzz /= fuzz.std()
        rim = np.clip(1 - d / 13, 0, 1)[..., None]; shade = 1 - rim * (.10 + .07 * fuzz[..., None])
        a = np.clip(d / 1.6, 0, 1); sh = gaussian_filter(np.roll(a, -3, 0), 4, mode='wrap') * .4
        col = np.where(a[..., None] > 0, P * shade * np.array([1, .985, .94]) ** rim, 29); A = a + (1 - a) * sh
        col = (col * a[..., None] + np.array([29, 20, 38.]) * (1 - a[..., None]) * sh[..., None]) / np.maximum(A, 1e-3)[..., None]
        return Image.fromarray(np.dstack([np.clip(col, 0, 255), A * 255]).astype('uint8'))
    def rip(n, amp, wrap=True):
        v = sum(k * (lambda g: g / g.std())(gaussian_filter(r.normal(size=n), q, mode='wrap')) for k, q in ((1, 34), (.45, 9), (.28, 2))); return v * amp
    W, H = 900, 72; y = np.arange(H)[:, None]; finish(np.pad(y > 30 + rip(W, 6), ((0, 0), (0, 0)))).resize((W // 2 * 2, H)).save(f'{OUT}/edge.webp', quality=88, method=6)
    N = 480; y, x = np.mgrid[0:N, 0:N]; e = [26 + rip(N, 5) for _ in range(4)]
    finish((y > e[0][x]) & (N - y > e[1][x]) & (x > e[2][y]) & (N - x > e[3][y])).save(f'{OUT}/card.webp', quality=88, method=6)

def scenery():
    import random; r = random.Random(4)
    def pine(x, y, h, w=.5): return ''.join(f'<path d="M{x} {y-h*(1-.26*i)}L{x+h*w*(.3+.18*i)} {y-h*(.5-.25*i)}Q{x} {y-h*(.42-.25*i)} {x-h*w*(.3+.18*i)} {y-h*(.5-.25*i)}Z"/>' for i in (2, 1, 0))
    far = ''.join(pine(x, 294 + r.randint(-8, 10), r.randint(95, 140)) for x in range(-10, 520, 42))
    near = pine(20, 356, 215) + pine(486, 360, 230) + pine(92, 336, 135) + pine(415, 336, 140)
    cloud = lambda x, y, s: f'<g transform="translate({x} {y}) scale({s})">{el(0,0,46,20)}{el(-22,-10,24,20)}{el(10,-16,28,24)}{el(36,-4,24,16)}</g>'
    star = ''.join(f'<g transform="translate({x} {y}) scale({s}) translate(-100 -100)">{STAR}</g>' for x, y, s in [(60, 60, .1), (170, 46, .07), (250, 104, .1), (330, 40, .08), (455, 150, .09), (28, 170, .07), (150, 142, .06)])
    # Neither sun may sit behind the campfire (30% across a TV), or the fire and its jackpot stop standing out.
    # The night passes: the same camp at dusk (a sinking sun), at midnight (the moon) and at dawn (a rising sun with paper rays)
    import math
    def rays(x, y, a, b): return ''.join(f'<path d="M{x+a*math.cos(k-.13):.1f} {y+a*math.sin(k-.13):.1f}L{x+b*math.cos(k):.1f} {y+b*math.sin(k):.1f}L{x+a*math.cos(k+.13):.1f} {y+a*math.sin(k+.13):.1f}Z"/>' for k in (math.pi * n / 7 for n in range(14)))
    def camp(sky, hill1, hill2, light, wisp, meadow, trees, front, ground, ring):
        return [L('<rect width="500" height="1000"/>', sky, 0, 1), L('<path d="M0 150Q120 110 260 156T500 140V1000H0Z"/>', hill1, 5, 9, cast=5), *light[0], L('<path d="M0 226Q150 190 300 226T500 212V1000H0Z"/>', hill2, 5, 9, cast=5), *light[1], L(cloud(395, 118, 1), wisp, 9, 14, cast=6),
           L('<path d="M0 262Q110 196 230 250T500 222V1000H0Z"/>', meadow, 8, 16, cast=7), L(far, trees, 5, 9, cast=5), L(near, front, 8, 13, cast=7),
           L('<path d="M0 326Q250 262 500 326V1000H0Z"/>', ground, 9, 18, cast=8), L(el(250, 455, 205, 112), ring, 5, 20, cast=3)]
    moon = [L(star, '#f3c94f', 4, 5, cast=2), L('<path d="M112 70A44 44 0 1 0 150 128A38 38 0 0 1 112 70Z"/>', '#f5d98a', 11, 14, cast=5)]
    kw = dict(box='0 0 500 1000', seed=30, strip=120, wear=.12, relief=.75, lump=3, shadow=False, ss=1)
    return {'scene': (camp('#23466f', '#2f6485', '#4a8794', ([], moon), '#e6dcc4', '#3d7a62', '#2b5d50', '#1f4a45', '#6d4a3c', '#80594a'), 900, 1800, kw),
        'scene-dusk': (camp('#7a4a86', '#c9617a', '#e8895a', ([L(el(66, 196, 46, 46), '#ffc648', 9, 18, cast=5)], []), '#f0b9a0', '#6d7a4e', '#4a5a4a', '#34433f', '#744a3a', '#8b5b48'), 900, 1800, kw),
        'scene-dawn': (camp('#8fc3dc', '#f4b7a4', '#f8d29a', ([L(rays(66, 166, 52, 82), '#f7b23c', 6, 8, cast=3), L(el(66, 166, 45, 45), '#ffd75a', 11, 18, cast=5)], []), '#fbf3e2', '#7cae6a', '#4f8f63', '#39735a', '#8a6048', '#a0735a'), 900, 1800, kw)}

def title():
    from fontTools.ttLib import TTFont
    f = TTFont(f'{ROOT}/fonts/londrina-solid-latin-900-normal.woff2'); gs, cm = f.getGlyphSet(), f.getBestCmap(); f.flavor = None
    from fontTools.pens.svgPathPen import SVGPathPen
    cols = ['#d63a1c', '#f0a41f', '#3b8d94', '#f3ead6', '#d8551f', '#7553a0', '#6cae3a', '#e98aa0', '#f0b429']; lay = []; i = 0
    s = 306 / f['head'].unitsPerEm
    for word, y in (('LAST', 262), ('SPARK', 520)):
        width = sum(gs[cm[ord(c)]].width for c in word) * s; x = 380 - width / 2
        for c in word:
            g = gs[cm[ord(c)]]; p = SVGPathPen(gs); g.draw(p); rot = [-6, 4, -3, 6, 5, -4, 3, -5, 4][i]
            lay.append(L(f'<g transform="translate({x} {y}) rotate({rot} {g.width*s/2} -110) scale({s} {-s})"><path d="{p.getCommands()}" stroke="#fff" stroke-width="{16/s}"/></g>', cols[i], 20, 26, cast=6)); x += g.width * s; i += 1
    return {'title': (lay, 760, 560, dict(seed=17, strip=56, wear=.6, lump=2.6))}

def make(job):
    n, (lay, w, h, kw) = job
    im = sculpt(lay, w, h, **kw); line = INKED.get(n.split('-')[0])
    if line: im = ink(im, line, kw.get('seed', 1))
    im.save(f'{OUT}/{n}.webp' if n[0] != '_' and n != 'paper' else f'{tempfile.gettempdir()}/{n}.png', quality=84, method=6); return n
if __name__ == '__main__':
    os.makedirs(OUT, exist_ok=True); J = {**jobs(), **title()}
    if len(sys.argv) > 1: J = {k: v for k, v in J.items() if sys.argv[1] in k or (sys.argv[1] == 'inked' and k.split('-')[0] in INKED)}
    if len(sys.argv) < 2 or 'tex' in sys.argv[1]: texture().save(f'{OUT}/tex.webp', quality=92, method=6)
    if len(sys.argv) < 2 or sys.argv[1] in ('edge', 'card', 'torn'): torn()
    if len(sys.argv) < 2 or sys.argv[1] in ('frame', 'inked'): frame()
    with Pool(4) as p: print(len(p.map(make, J.items(), chunksize=1)), 'made')
    for n, s in (('fire', 400), ('wick', 160)):   # three poses side by side
        if f'_{n}0' in J:
            o = Image.new('RGBA', (s * 3, s))
            for i in range(3): o.paste(Image.open(f'{tempfile.gettempdir()}/_{n}{i}.png'), (i * s, 0))
            o.save(f'{OUT}/{n}.webp', quality=86, method=6)
    if len(sys.argv) < 2:
        bg = Image.open(f'{tempfile.gettempdir()}/paper.png').convert('RGB').resize((512, 512)); f = Image.open(f'{OUT}/fire.webp').crop((0, 0, 400, 400)).resize((330, 330), Image.LANCZOS)
        ic = Image.fromarray((np.asarray(bg, float) * rgb('#3f6ea0')).astype('uint8')); ic.paste(f, (91, 84), f); os.makedirs(f'{ROOT}/icons', exist_ok=True)
        for n in (512, 192): ic.resize((n, n), Image.LANCZOS).save(f'{ROOT}/icons/icon-{n}.png')
