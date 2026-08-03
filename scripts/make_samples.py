"""Rebuild QuadTone's original demo recordings with Python and FFmpeg."""
from pathlib import Path
import math
import struct
import subprocess

ROOT = Path(__file__).resolve().parents[1]
TRACKS = [
    ("solar-drift", 125, [(64,1),(67,.5),(71,.5),(69,1),(67,1),(62,1),(66,.5),(69,.5),(71,2),(67,1),(71,.5),(74,.5),(73,1),(69,1),(67,1),(66,1),(64,2)]),
    ("violet-orbit", 100, [(69,.5),(76,.5),(72,1),(71,.5),(67,.5),(64,1),(67,.5),(74,.5),(71,1),(69,2)]),
    ("afterglow", 140, [(72,.5),(76,.5),(79,.5),(81,.5),(79,1),(74,1),(77,.5),(74,.5),(70,1),(72,2),(67,1),(70,.5),(72,1.5)])
]
rate = 32000
for voice, (slug, bpm, notes) in enumerate(TRACKS):
    pcm = bytearray()
    for i, (pitch, beats) in enumerate(notes):
        duration = beats * 60 / bpm
        freq = 440 * 2 ** ((pitch - 69) / 12)
        for j in range(round(duration * rate)):
            t = j / rate
            phase = math.tau * freq * t
            env = min(1, t / .007, max(0, (duration * .91 - t) / .025))
            lead = math.sin(phase) + (.36, .12, .48)[voice] * math.sin(2 * phase) + .17 * math.sin(3 * phase)
            bass = .12 * math.sin(phase / 2) * math.exp(-t * 10)
            sample = env * (lead * (.32 + .38 * math.exp(-t * (4 + voice))) + bass)
            pcm.extend(struct.pack('<h', int(30000 * max(-1, min(1, sample)))))
    subprocess.run(['ffmpeg','-hide_banner','-loglevel','error','-y','-f','s16le','-ar',str(rate),'-ac','1','-i','pipe:0','-c:a','libmp3lame','-b:a','96k',str(ROOT/'public'/'samples'/(slug+'.mp3'))], input=pcm, check=True)
