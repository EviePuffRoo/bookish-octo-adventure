#!/usr/bin/env python3
"""Pack the CC0 sample banks into assets/sound/*.ogg (mono Vorbis). Needs ffmpeg.
usage: python3 -I tools/pack_sounds.py <sources_dir> <out_dir>
<sources_dir> holds the extracted OpenGameArt downloads (see assets/CREDITS.md):
  rpg/ (80 CC0 RPG SFX), mw/ (100 CC0 metal and wood SFX), book/, foot/, split/, dl/<slug>/ for the single-file packs."""
import subprocess, sys, os, re, array
SRC, OUT = sys.argv[1], sys.argv[2]
os.makedirs(OUT, exist_ok=True)
def run(args, **k): return subprocess.run(['ffmpeg', '-hide_banner', '-loglevel', 'error', '-y'] + args, **k)
def pcm(path, ss=0, t=None):
    a = ['-ss', str(ss)] + (['-t', str(t)] if t else []) + ['-i', path, '-ac', '1', '-ar', '22050', '-f', 's16le', '-']
    r = subprocess.run(['ffmpeg', '-hide_banner', '-loglevel', 'error'] + a, capture_output=True)
    s = array.array('h'); s.frombytes(r.stdout[:len(r.stdout) // 2 * 2]); return s
def windows(path, win, n, stride=.25):
    s = pcm(path); sr = 22050; w = int(win * sr); cand = []
    for i in range(0, len(s) - w, int(stride * sr)):
        seg = s[i:i + w]; cand.append((sum(x * x for x in seg) / w, i / sr))
    cand.sort(reverse=True); out = []
    for e, t in cand:
        if all(abs(t - u) >= win for u in out): out.append(t)
        if len(out) == n: break
    return sorted(out)
def peak_db(path, af):
    r = subprocess.run(['ffmpeg', '-hide_banner', '-i', path, '-af', af + ',volumedetect', '-f', 'null', '-'], capture_output=True, text=True)
    m = re.search(r'max_volume: (-?[\d.]+) dB', r.stderr); return float(m.group(1)) if m else 0
def enc(src, out, ss=0, dur=None, fade=.05, target=-4, sr=44100, br='64k', lp=None, hp=None):
    af = ['silenceremove=start_periods=1:start_threshold=-48dB:start_silence=0.01'] if ss is not None else []
    if lp: af.append(f'lowpass=f={lp}')
    if hp: af.append(f'highpass=f={hp}')
    pre = ','.join(af) or 'anull'
    inp = ['-ss', str(ss or 0)] + (['-t', str(dur)] if dur else []) + ['-i', src, '-ac', '1', '-ar', str(sr)]
    tmp = out + '.tmp.wav'; run(inp + ['-af', pre, tmp])
    d = float(subprocess.run(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', tmp], capture_output=True, text=True).stdout)
    gain = target - peak_db(tmp, 'anull')
    run(['-i', tmp, '-af', f'volume={gain}dB,afade=t=in:d=0.004,afade=t=out:st={max(0, d - fade):.3f}:d={fade}', '-c:a', 'libvorbis', '-b:a', br, out]); os.remove(tmp)
def loop(src, out, ss, L, x=1.5, br='56k', sr=32000, lp=None, target=-14):
    # seamless loop: the first x seconds crossfade with the audio that follows the loop end
    f = f'lowpass=f={lp},' if lp else ''
    g = (f'[0:a]{f}atrim={ss + L}:{ss + L + x},asetpts=PTS-STARTPTS[b];[0:a]{f}atrim={ss}:{ss + x},asetpts=PTS-STARTPTS[a0];'
         f'[0:a]{f}atrim={ss + x}:{ss + L},asetpts=PTS-STARTPTS[a1];[b][a0]acrossfade=d={x}:c1=tri:c2=tri[h];[h][a1]concat=n=2:v=0:a=1[o]')
    tmp = out + '.tmp.wav'; run(['-i', src, '-filter_complex', g, '-map', '[o]', '-ac', '1', '-ar', str(sr), tmp])
    gain = target - peak_db(tmp, 'anull')
    run(['-i', tmp, '-af', f'volume={gain}dB', '-c:a', 'libvorbis', '-b:a', br, out]); os.remove(tmp)
def P(*a): return os.path.join(SRC, *a)
def bank(name, files, **k):
    for i, f in enumerate(files): enc(f, os.path.join(OUT, f'{name}{i + 1}.ogg'), **k)
def wins(name, src, win, n, **k):
    for i, t in enumerate(windows(src, win, n)): enc(src, os.path.join(OUT, f'{name}{i + 1}.ogg'), ss=t, dur=win, fade=.12, **k)
rpg = lambda *n: [P('rpg', x + '.ogg') for x in n]
mw = lambda *n: [P('mw', x + '.ogg') for x in n]
bank('wood', rpg('wood_01', 'wood_02', 'wood_03', 'wood_04'), target=-6)
bank('timber', mw('wood_hit_01', 'wood_hit_03', 'wood_hit_05', 'wood_hit_07'), target=-5, dur=.7)
bank('thud', mw('wood_slam_01', 'wood_slam_02', 'wood_slam_03', 'wood_falling_02'), target=-4, dur=1.0)
bank('stone', rpg('item_stone_01', 'item_stone_02', 'item_stone_03', 'item_stone_04'), target=-6)
bank('rock', rpg('stones_01', 'stones_02', 'stones_03', 'stones_04'), target=-5)
bank('coin', rpg('item_coins_01', 'item_coins_02', 'item_coins_03', 'item_coins_04'), target=-8)
bank('gem', rpg('item_gem_01', 'item_gem_02', 'item_gem_03', 'item_gem_04'), target=-9)
bank('clang', mw('metal_hit_01', 'metal_hit_02', 'metal_hit_03', 'metal_hit_04'), target=-7, dur=.9)
bank('hammer', mw('hammer_01', 'hammer_02', 'hammer_03', 'hammer_04'), target=-5, dur=.8)
bank('chain', rpg('chain_01', 'chain_02', 'chain_03'), target=-8)
bank('lock', rpg('lock_01', 'lock_02', 'lock_03'), target=-8)
bank('break', mw('wood_breaking_01', 'wood_breaking_02', 'wood_cracking_02'), target=-5, dur=1.6, fade=.2)
bank('book', rpg('book_01', 'book_02', 'book_03', 'book_04'), target=-8)
bank('page', [P('book', f'book_flip.{i}.ogg') for i in (2, 5, 8)], target=-8)
bank('squeak', mw('wood_squeak_01', 'wood_squeak_02'), target=-9, dur=1.2, fade=.15)
bank('bell', [P('dl', 'bell-dingschimes', f'bell_ding{i}.wav') for i in (1, 2, 3, 4)], target=-6, dur=3.2, fade=.8)
bank('door', [P('dl', 'stone-door', 'stone_door.ogg')], target=-7, fade=.2)
bank('sack', [P('dl', 'sack-of-gold', 'gold_sack.wav')], target=-8, dur=1.4, fade=.2)
bank('anvil', [P('dl', 'hammer-on-anvil', 'forger_0.ogg')], target=-8, dur=1.2, fade=.3)
bank('fall', [P('dl', 'tree-chop-fall-thud', 'chop-tree-fall.ogg')], target=-7, dur=2.0, fade=.3)
bank('splash', [P('split', 'ezwa-water_splash', f'water_splash-0{i}.flac') for i in (1, 3, 5)], target=-9, dur=1.2, fade=.2)
bank('step', [P('foot', 'Fantozzi-footsteps', 'ogg', f'Fantozzi-{k}{s}{i}.ogg') for k, s, i in (('Sand', 'L', 1), ('Sand', 'R', 2), ('Stone', 'L', 1), ('Stone', 'R', 2))], target=-11, dur=.45)
wins('cloth', P('dl', 'fabric-rustling', 'rustling.ogg'), 1.0, 4, target=-9)
wins('hoof', P('dl', 'horse-trotting', 'Trot.ogg'), .7, 3, target=-9)
wins('creak', P('dl', 'tree-creaking', 'tree_creak.flac'), 1.4, 2, target=-10)
wins('wave', P('dl', 'beach-ocean-waves', 'wave_01_cc0-18363__jasinski__alkaibeach.flac'), 3.5, 1, target=-8, sr=32000)
# ambient beds (looped): land birds, land wind, sea surf, underground drips, village murmur
loop(P('dl', 'park-ambiences', 'park_ambience_birds.wav'), os.path.join(OUT, 'bed_birds.ogg'), 20, 22)
loop(P('dl', 'park-ambiences', 'park_ambience_wind.wav'), os.path.join(OUT, 'bed_wind.ogg'), 10, 16, lp=1800, sr=22050, br='40k')
beach = [P('dl', 'beach-ocean-waves', f'wave_0{i}_cc0-18363__jasinski__alkaibeach.flac') for i in (1, 2, 3, 4)]
run(sum([['-i', b] for b in beach], []) + ['-filter_complex', ''.join(f'[{i}:a]aresample=32000,pan=mono|c0=c0[w{i}];' for i in range(4)) + '[w0][w1]acrossfade=d=0.8[x1];[x1][w2]acrossfade=d=0.8[x2];[x2][w3]acrossfade=d=0.8[o]', '-map', '[o]', os.path.join(OUT, 'surf.tmp.wav')])
d = float(subprocess.run(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', os.path.join(OUT, 'surf.tmp.wav')], capture_output=True, text=True).stdout)
loop(os.path.join(OUT, 'surf.tmp.wav'), os.path.join(OUT, 'bed_surf.ogg'), 0, d - 1.6, x=1.5, lp=3500); os.remove(os.path.join(OUT, 'surf.tmp.wav'))
loop(P('dl', 'dripping-water-loop', 'atmosbasement.mp3_.flac'), os.path.join(OUT, 'bed_drip.ogg'), 0, 17, x=1.5, sr=32000)
loop(P('dl', 'crowd-shoutingspeaking-ambience', 'crowd_shouting_0.ogg'), os.path.join(OUT, 'bed_crowd.ogg'), 2, 22, lp=900, sr=22050, br='40k')
