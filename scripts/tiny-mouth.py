"""Bake Tiny's two supplied live mixes into 25 Hz mouth cues.

Run with python3 scripts/tiny-mouth.py (ffmpeg, numpy, scipy).
Playback indexes the precomputed cues; no runtime signal processing is needed.
"""
import json
from pathlib import Path
from subprocess import check_output

import numpy as np
from scipy.ndimage import gaussian_filter1d, median_filter, uniform_filter1d

ROOT = Path(__file__).resolve().parents[1]
FPS, RATE = 25, 12000
STEP = RATE // FPS
OUTPUT = ROOT / "src/game-v2/assets/tiny-mouth.json"

# Hand-checked exceptions in seconds for these particular room recordings. Rest
# windows suppress loud audience, drum hits and solos. Long vowel shapes need a
# stable silhouette even as the vibrato sweeps across frequency bands.
REST = [
    [(5.98, 6.2), (9.57, 9.94), (17.28, 17.46), (20.83, 21.22),
     (24, 26.38), (29.12, 29.88), (31.5, 33.22), (35.74, 40.22),
     (41.43, 43.63), (45.68, 46.08), (46.7, 48.26), (49.21, 49.48),
     (54.67, 55.07), (58.74, 58.94), (66.17, 66.46), (69.28, 71.22),
     (74.12, 75.21), (76.49, 78.22), (80.58, 85.2), (86.05, 87.1),
     (88.68, 89.28), (90.2, 92.74), (93.72, 93.97), (106.82, 107.29),
     (110.86, 111.12), (118.37, 119.08), (121.45, 122)],
    [(0, 2.23), (12.62, 13.26), (14.4, 14.59), (20.46, 20.63),
     (22.52, 23.25), (25.75, 26.26), (30.67, 31.36), (31.64, 31.82),
     (32.37, 32.47), (33.56, 34.23), (35.79, 36.22), (40.46, 40.65),
     (43.53, 43.86), (46.9, 49.02), (49.5, 50.11), (50.67, 51.24),
     (51.71, 52.29), (59.86, 60.54), (65.49, 65.96), (68.72, 69.31),
     (71.77, 72.27), (77.36, 77.7), (79.83, 80.56), (82.29, 82.93),
     (86.62, 86.88), (89.89, 90.3), (93.39, 95.43), (99.07, 99.82),
     (100.07, 101.63), (104.71, 105.53), (106.53, 107.09),
     (108.69, 108.94), (111.83, 113.3), (114.66, 115.5), (117.79, 118.55),
     (119.66, 120.12), (121.5, 124.12), (127.59, 128.46), (130.42, 130.78),
     (131.42, 131.86), (139.54, 140.89), (141.76, 142.58),
     (143.89, 144.77), (147.18, 148.62), (153.56, 158.85),
     (160.22, 160.9), (162.53, 163.06), (165.37, 166.06), (168.38, 169.05),
     (170.54, 170.87), (174.88, 175.3), (177.94, 178.24), (184.41, 185.36),
     (188.75, 189.15), (193.82, 196.36), (196.8, 197.28), (197.94, 198.39),
     (203.53, 204.26), (204.66, 205.06), (205.51, 205.9), (206.24, 206.64),
     (207.06, 207.3), (211.97, 213.92), (221.43, 222.72),
     (223.25, 223.91), (224.37, 224.95), (225.76, 227)]
]
ROUND = [
    [(5.37, 5.9), (6.64, 6.96), (10.21, 10.53), (13.85, 14.13), (18.41, 19.22),
     (26.4, 27.36), (27.7, 29.08), (29.97, 30.32), (33.25, 33.58),
     (40.4, 41.38), (43.66, 44.07), (44.46, 44.8), (48.28, 48.61),
     (51.57, 51.98), (55.35, 55.62), (59.2, 59.53), (63.83, 64.52),
     (71.33, 72.09), (72.69, 74.03), (75.21, 75.5), (78.3, 78.52),
     (85.38, 86.03), (87.13, 87.43), (87.9, 88.21), (92.77, 93.16),
     (95.89, 96.2), (100.54, 100.9), (107.89, 108.61), (114.42, 118.29)],
    [(7.68, 9.2), (10.25, 12.56), (14.11, 14.36), (18.96, 19.61),
     (32.08, 32.38), (41.53, 43.47), (43.91, 44.94), (45.85, 46.87),
     (63.25, 65.45), (76.13, 77.32), (78.4, 78.8), (88.12, 89.84),
     (90.33, 91.68), (92.44, 93.31), (97.08, 99), (101.72, 103.38),
     (104.16, 104.61), (120.02, 120.73), (125.85, 127.51), (134.09, 139.45),
     (141.42, 141.77), (143.36, 143.9), (148.64, 153.52), (164.02, 165.32),
     (166.53, 166.88), (176.9, 177.87), (178.28, 184.4), (186.03, 188.74),
     (189.99, 193.78), (199.66, 200.87), (207.4, 208.19), (214, 215.26),
     (217.37, 221.42)]
]
WIDE = [
    [(1.18, 1.49), (3.58, 5.01), (7.27, 8.93), (10.95, 12.48),
     (14.56, 16.1), (21.34, 22.75), (30.59, 31.32), (33.76, 35.27),
     (49.57, 50.83), (52.49, 54.41), (56.43, 58.31), (60.05, 61.59),
     (66.55, 67.79), (79, 80.29), (94.02, 95.25), (96.71, 98.36),
     (101.33, 102.41), (104.29, 105.72), (111.16, 112.47), (112.68, 114.35),
     (119.53, 121.3)],
    [(2.32, 5.66), (6.29, 7.48), (14.82, 17.12), (23.39, 24.57),
     (26.32, 27.82), (29.22, 30.52), (32.53, 33.48), (36.82, 38.04),
     (49.04, 49.44), (50.14, 50.61), (51.26, 51.64), (52.34, 54.82),
     (57.05, 59.28), (61.19, 62.87), (69.87, 71.7), (72.65, 74.02),
     (78.98, 79.77), (83.24, 84.63), (105.7, 106.32), (107.52, 108.43),
     (113.42, 114.5), (115.81, 117.39), (132.04, 134.08), (145.67, 146.98),
     (167.27, 168.32), (171.79, 173.1), (185.4, 185.96), (189.2, 189.85),
     (198.41, 199.34), (200.98, 202.83), (208.8, 211.92)]
]


def cues(index):
    track = ROOT / f"public/game-v2/tiny/set-{index + 1}.mp3"
    data = check_output(["ffmpeg", "-v", "error", "-i", str(track), "-ac", "1",
                         "-ar", str(RATE), "-f", "f32le", "-"])
    samples = np.frombuffer(data, dtype="<f4")
    # Center one 80ms window on each 40ms interval, preserving partial last frames.
    t = (np.arange((len(samples) + STEP - 1) // STEP) + 0.5) / FPS
    padded = np.pad(samples, (STEP // 2, 3 * STEP // 2 - 1))
    frames = np.lib.stride_tricks.sliding_window_view(padded, 2 * STEP)[::STEP]
    spectrum = abs(np.fft.rfft(frames * np.hanning(2 * STEP), n=RATE // 10))
    # Downweight steady backing and broadband hits before measuring vowel energy.
    backing = uniform_filter1d(spectrum, size=47, axis=0)
    noise = uniform_filter1d(spectrum, size=15, axis=1)
    peaks = np.maximum(spectrum - 0.44 * noise - 0.38 * backing, 0)

    def band(low, high):
        return np.linalg.norm(peaks[:, low // 10: high // 10], axis=1)

    def db(a):
        return 20 * np.log10(a + 1e-7)

    def within(windows):
        return np.logical_or.reduce([(t >= a) & (t < b) for a, b in windows])

    strength = db(np.hypot(band(430, 1350), 1.35 * band(1350, 3150)))
    lower, upper = np.percentile(strength, [14, 93])
    opening = (strength - lower) / (upper - lower)
    # Follow local syllable attacks too, so compression doesn't hold the jaw open.
    opening += 0.017 * (strength - uniform_filter1d(strength, 15))
    opening = gaussian_filter1d(np.clip(opening, 0, 1), 0.83)
    color = gaussian_filter1d(db(band(1450, 3100)) - db(band(270, 1200)), 1.5)
    shape = np.select([color < -19, color > -4], [5, 10], default=0)
    for windows, family in [(ROUND[index], 5), (WIDE[index], 10)]:
        held = within(windows)
        shape[held] = family
        opening[held] = np.maximum(opening[held], 0.39 if family == 5 else 0.53)
    shape = median_filter(shape, size=3)
    aperture = median_filter(np.rint(opening * 5).astype(int), size=3)
    aperture[within(REST[index])] = 0
    result = np.where(aperture, shape + aperture, 0)
    assert len(result) == len(t) and result.min() >= 0 and result.max() <= 15
    return "".join(format(code, 'x') for code in result)


if __name__ == "__main__":
    tracks = [cues(i) for i in range(2)]
    OUTPUT.write_text(json.dumps(tracks, separators=(",", ":")) + "\n")
    print("Mouth frames:", [len(track) for track in tracks])
