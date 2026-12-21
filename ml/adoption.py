"""Historical Adoption Prediction evaluation using authorized training data only."""
from __future__ import annotations

import argparse
import csv
import hashlib
import io
import json
import os
import time
import zipfile
from collections import Counter, defaultdict
from dataclasses import dataclass
from pathlib import Path

import numpy as np
import onnxruntime as ort
from PIL import Image, ImageOps, ImageDraw, UnidentifiedImageError

from prepare_model import ROOT, MODEL, hist, unit, apply_historical_selection

SEED = 20261220
ALPHAS = [0, .25, .5, .75, 1]
METHODS = ["random", "0", "0.25", "0.5", "0.75", "1"]
POOL_SIZES = [11, 50]
RANDOM_REPEATS = 10
BOOTSTRAP_REPEATS = 1000
DISCOUNTS = 1 / np.log2(np.arange(2, 5))
BITCOUNTS = np.array([i.bit_count() for i in range(128)], dtype=np.float32)
SPECIES = {1: "dog", 2: "cat"}
IMAGE_ERRORS = (UnidentifiedImageError, OSError, ValueError, Image.DecompressionBombError)


class TrainingSource:
    """Read the explicit authorized training archive or equivalent extracted layout."""
    def __init__(self, path):
        self.path = Path(path)
        self.archive = None
        self.files = {}
        if self.path.is_file():
            self.archive = zipfile.ZipFile(self.path)
            names = [n for n in self.archive.namelist() if not n.endswith("/")]
            self.files = {n.replace("\\", "/"): n for n in names}
            candidates = sorted(n for n in self.files if n.endswith("train/train.csv"))
            if not candidates and "train.csv" in self.files:
                candidates = ["train.csv"]
            if len(candidates) != 1:
                raise ValueError("Expected exactly one Adoption Prediction training CSV in the archive.")
            self.csv_name = candidates[0]
            tail = "train/train.csv" if self.csv_name.endswith("train/train.csv") else "train.csv"
            self.prefix = self.csv_name[:-len(tail)]
            image_prefix = self.prefix + "train_images/"
            self.image_names = sorted(n for n in self.files if n.startswith(image_prefix) and n.lower().endswith((".jpg", ".jpeg")))
        elif self.path.is_dir():
            if (self.path / "train/train.csv").is_file():
                self.csv_name = "train/train.csv"
            elif (self.path / "train.csv").is_file():
                self.csv_name = "train.csv"
            else:
                raise ValueError("Expected train/train.csv or train.csv in the authorized training directory.")
            self.prefix = ""
            photo_dir = self.path / "train_images"
            # The official mounted input provides image filenames through one directory listing.
            # Defer readability checks to the existing decode stage, avoiding remote stat calls
            # for every entry; an unusable image is still counted and excluded there.
            print("Listing mounted training image filenames...", flush=True)
            self.image_names = sorted("train_images/" + name for name in os.listdir(photo_dir) if name.lower().endswith((".jpg", ".jpeg")))
        else:
            raise ValueError("Provide the authorized Adoption Prediction ZIP or extracted training folder.")
        if not self.image_names:
            raise ValueError("The authorized input contains no training images.")

    def read(self, name):
        if self.archive:
            return self.archive.read(self.files[name])
        return (self.path / name).read_bytes()

    def exists(self, name):
        return name in self.files if self.archive else (self.path / name).is_file()

    def dictionary(self, name, alternatives):
        for variant in [name, *alternatives]:
            full = self.prefix + variant
            if self.exists(full):
                return self.read(full)
        raise ValueError("Official training lookup dictionary is missing: " + name)

    def __enter__(self):
        return self

    def __exit__(self, *_):
        if self.archive:
            self.archive.close()


@dataclass
class Profile:
    ident: str
    rescuer: str
    species: int
    colors: int
    breed: int | None
    first: str = ""
    alternative: str = ""


@dataclass
class PhotoHash:
    sha: bytes
    dhash: int
    vhash: int
    tiny: np.ndarray


@dataclass
class Feature:
    histogram: np.ndarray
    embedding: np.ndarray
    luminance: float


def csv_rows(data):
    return list(csv.DictReader(io.StringIO(data.decode("utf-8-sig"))))


def source_metadata(source):
    raw = source.read(source.csv_name)
    color_data = source.dictionary("color_labels.csv", ["ColorLabels.csv", "PetFinder-ColorLabels.csv"])
    breed_data = source.dictionary("breed_labels.csv", ["BreedLabels.csv", "PetFinder-BreedLabels.csv"])
    rows = csv_rows(raw)
    colors = {int(r["ColorID"]): r["ColorName"] for r in csv_rows(color_data)}
    breeds = {int(r["BreedID"]): (int(r["Type"]), r["BreedName"]) for r in csv_rows(breed_data)}
    assert set(colors) == set(range(1, 8)), "Unexpected official coat-color dictionary."
    assert set(t for t, _ in breeds.values()) == set(SPECIES)
    metadata = {
        "training_csv": source.csv_name,
        "training_rows": len(rows),
        "training_images": len(source.image_names),
        "csv_sha256": hashlib.sha256(raw).hexdigest(),
        "color_dictionary_sha256": hashlib.sha256(color_data).hexdigest(),
        "breed_dictionary_sha256": hashlib.sha256(breed_data).hexdigest(),
        "color_dictionary": {str(k): v for k, v in colors.items()},
        "breed_dictionary_count": len(breeds),
        "input_format": "zip" if source.archive else "extracted directory",
    }
    return rows, colors, breeds, metadata


def filter_profiles(rows, color_names, breeds):
    identifiers = Counter((r.get("PetID") or "").strip() for r in rows)
    exclusions = Counter({k:0 for k in ["unknown_quantity","multi_animal","missing_or_ambiguous_profile_id","missing_rescuer","unknown_species","invalid_colors"]})
    result = []
    for row in rows:
        ident = (row.get("PetID") or "").strip()
        rescuer = (row.get("RescuerID") or "").strip()
        try:
            count = int(row["Quantity"])
        except (KeyError, ValueError, TypeError):
            exclusions["unknown_quantity"] += 1
            continue
        if count != 1:
            exclusions["multi_animal"] += 1
            continue
        if not ident or identifiers[ident] != 1:
            exclusions["missing_or_ambiguous_profile_id"] += 1
            continue
        if not rescuer:
            exclusions["missing_rescuer"] += 1
            continue
        try:
            species = int(row["Type"])
        except (KeyError, ValueError, TypeError):
            species = 0
        if species not in SPECIES:
            exclusions["unknown_species"] += 1
            continue
        try:
            coat = [int(row[f"Color{i}"]) for i in (1, 2, 3)]
        except (KeyError, ValueError, TypeError):
            exclusions["invalid_colors"] += 1
            continue
        values = {code for code in coat if code != 0}
        if not values or any(code not in color_names for code in values):
            exclusions["invalid_colors"] += 1
            continue
        mask = sum(1 << (code - 1) for code in values)
        breed = None
        try:
            b1, b2 = int(row["Breed1"]), int(row["Breed2"])
            if b1 in breeds and breeds[b1][0] == species and b2 in (0, b1) and "mixed" not in breeds[b1][1].casefold():
                breed = b1
        except (KeyError, ValueError, TypeError):
            pass
        result.append(Profile(ident, rescuer, species, mask, breed))
    return sorted(result, key=lambda p: p.ident), dict(exclusions)


def image_members(source, profiles):
    allowed = {p.ident for p in profiles}
    by_id = defaultdict(list)
    unparsed = 0
    for name in source.image_names:
        stem = Path(name).stem
        try:
            ident, number = stem.rsplit("-", 1)
            index = int(number)
        except ValueError:
            unparsed += 1
            continue
        if ident in allowed:
            by_id[ident].append((index, name))
    for ident in by_id:
        by_id[ident].sort()
    return by_id, unparsed


def read_image(source, name):
    data = source.read(name)

    with Image.open(io.BytesIO(data)) as image:
        oriented = ImageOps.exif_transpose(image).convert("RGB")
        oriented.load()
    return data, oriented


def photo_hash(data, image):
    gray = image.convert("L")
    h = np.asarray(gray.resize((9, 8), Image.Resampling.BILINEAR))
    v = np.asarray(gray.resize((8, 9), Image.Resampling.BILINEAR))
    dh = int.from_bytes(np.packbits((h[:, 1:] > h[:, :-1]).ravel()).tobytes(), "big")
    vh = int.from_bytes(np.packbits((v[1:, :] > v[:-1, :]).ravel()).tobytes(), "big")
    tiny = np.asarray(image.resize((8, 8), Image.Resampling.BILINEAR), dtype=np.int16)
    return PhotoHash(hashlib.sha256(data).digest(), dh, vh, tiny)


def thumbnail_difference(a, b):
    return float(np.abs(a.tiny - b.tiny).mean())


def alternative_is_duplicate(first, other):
    if first.sha == other.sha:
        return True
    return ((first.dhash ^ other.dhash).bit_count() <= 6
            and (first.vhash ^ other.vhash).bit_count() <= 6
            and thumbnail_difference(first, other) <= 18)


class DuplicateIndex:
    """Multi-index for all earlier distinct-byte photos; no identities leave memory."""
    def __init__(self, size):
        self.parent = list(range(size))
        self.sizes = [1] * size
        self.exact = {}
        self.buckets = defaultdict(list)
        self.entries = []
        self.counts = Counter({k:0 for k in ["exact_reused_photos","exact_cross_profile_edges","exact_within_profile_repeats","near_cross_profile_horizontal_candidates","near_cross_profile_confirmed_edges","near_cross_profile_rejected_edges"]})
        self.audit = {"accepted": [], "rejected": []}
        self.audit_pairs = {"accepted": set(), "rejected": set()}

    def root(self, a):
        while a != self.parent[a]:
            self.parent[a] = self.parent[self.parent[a]]
            a = self.parent[a]
        return a

    def union(self, a, b):
        a, b = self.root(a), self.root(b)
        if a == b:
            return
        if self.sizes[a] < self.sizes[b]:
            a, b = b, a
        self.parent[b] = a
        self.sizes[a] += self.sizes[b]

    def audit_pair(self, kind, owner, previous_owner, name, prev_name, dh, vh, mae):
        pair = tuple(sorted((owner, previous_owner)))
        if pair in self.audit_pairs[kind] or len(self.audit[kind]) >= 4:
            return
        self.audit_pairs[kind].add(pair)
        self.audit[kind].append((prev_name, name, dh, vh, mae))

    def observe(self, owner, name, key):
        exact = self.exact.get(key.sha)
        if exact is not None:
            previous_owner, _, _ = self.entries[exact]
            self.counts["exact_reused_photos"] += 1
            if previous_owner != owner:
                self.counts["exact_cross_profile_edges"] += 1
                self.union(owner, previous_owner)
            else:
                self.counts["exact_within_profile_repeats"] += 1
            return

        # Hamming distance ≤3 guarantees at least one of four 16-bit chunks matches exactly.
        chunks = [(i, (key.dhash >> (16 * i)) & 65535) for i in range(4)]
        candidates = set()
        for chunk in chunks:
            candidates.update(self.buckets.get(chunk, ()))
        for index in sorted(candidates):
            previous_owner, prev_name, prev = self.entries[index]
            if previous_owner == owner:
                continue
            dh = (key.dhash ^ prev.dhash).bit_count()
            if dh > 3:
                continue
            self.counts["near_cross_profile_horizontal_candidates"] += 1
            vh = (key.vhash ^ prev.vhash).bit_count()
            mae = thumbnail_difference(key, prev)
            if vh <= 3 and mae <= 12:
                self.counts["near_cross_profile_confirmed_edges"] += 1
                self.union(owner, previous_owner)
                self.audit_pair("accepted", owner, previous_owner, name, prev_name, dh, vh, mae)
            else:
                self.counts["near_cross_profile_rejected_edges"] += 1
                self.audit_pair("rejected", owner, previous_owner, name, prev_name, dh, vh, mae)
        index = len(self.entries)
        self.entries.append((owner, name, key))
        self.exact[key.sha] = index
        for chunk in chunks:
            self.buckets[chunk].append(index)

    def clusters(self, profiles):
        groups = defaultdict(list)
        for i, profile in enumerate(profiles):
            if profile.first:
                groups[self.root(i)].append(i)
        duplicates = [group for group in groups.values() if len(group) > 1]
        drop = set(i for group in duplicates for i in group)
        return drop, {
            "multi_profile_clusters": len(duplicates),
            "profiles_removed": len(drop),
            "cross_rescuer_clusters": sum(len({profiles[i].rescuer for i in g}) > 1 for g in duplicates),
            "cross_species_clusters": sum(len({profiles[i].species for i in g}) > 1 for g in duplicates),
            "largest_cluster": max((len(g) for g in duplicates), default=0),
        }


def sample_rss_mib():
    try:
        import psutil
        return psutil.Process().memory_info().rss / (1024*1024)
    except ImportError:
        return 0.0


def scan_training_photos(source, profiles):
    by_id, unparsed = image_members(source, profiles)
    index = DuplicateIndex(len(profiles))
    counts = Counter({k:0 for k in ["listed_photos_for_eligible_metadata","profiles_without_training_photo","undecodable_or_unreadable_photos","decodable_photos","profiles_with_decodable_photo","first_usable_later_than_image_one","near_identical_alternate_frames_skipped","profiles_with_distinct_alternate","profiles_with_no_decodable_photo"]})
    counts["unparsed_image_names"]=unparsed
    memory_peak=sample_rss_mib()
    start = time.perf_counter()
    for owner, p in enumerate(profiles):
        names = by_id.get(p.ident, [])
        counts["listed_photos_for_eligible_metadata"] += len(names)
        if not names:
            counts["profiles_without_training_photo"] += 1
            continue
        first_hash = None
        for number, name in names:
            try:
                data, image = read_image(source, name)
                key = photo_hash(data, image)
            except IMAGE_ERRORS:
                counts["undecodable_or_unreadable_photos"] += 1
                continue
            counts["decodable_photos"] += 1
            index.observe(owner, name, key)
            if not p.first:
                p.first = name
                first_hash = key
                counts["profiles_with_decodable_photo"] += 1
                if number != 1:
                    counts["first_usable_later_than_image_one"] += 1
            elif not p.alternative:
                if alternative_is_duplicate(first_hash, key):
                    counts["near_identical_alternate_frames_skipped"] += 1
                else:
                    p.alternative = name
                    counts["profiles_with_distinct_alternate"] += 1
        if not p.first:
            counts["profiles_with_no_decodable_photo"] += 1
        if (owner + 1) % 1000 == 0:
            memory_peak=max(memory_peak,sample_rss_mib())
            print(f"Duplicate scan: {owner+1}/{len(profiles)} profiles; {counts['decodable_photos']} decoded photos", flush=True)
    drop, clusters = index.clusters(profiles)
    kept = [p for i, p in enumerate(profiles) if p.first and i not in drop]
    audit = index.audit
    counts.update(index.counts)
    return kept, dict(counts), clusters, audit, time.perf_counter() - start, max(memory_peak,sample_rss_mib())


def grouped_partition(profiles, fraction, seed):
    groups = defaultdict(list)
    for p in profiles:
        groups[p.rescuer].append(p)
    if len(groups) < 2:
        raise ValueError("Need at least two disjoint rescuer groups.")
    rng = np.random.default_rng(seed)
    keys = [str(k) for k in rng.permutation(sorted(groups))]
    cumulative = np.cumsum([len(groups[k]) for k in keys])
    cut = int(np.argmin(np.abs(cumulative[:-1] - len(profiles) * fraction))) + 1
    left = [p for k in keys[:cut] for p in groups[k]]
    right = [p for k in keys[cut:] for p in groups[k]]
    assert not ({p.rescuer for p in left} & {p.rescuer for p in right})
    return sorted(left, key=lambda p: p.ident), sorted(right, key=lambda p: p.ident)


def cap_by_group(profiles, cap, seed):
    if cap <= 0 or cap >= len(profiles):
        return profiles
    groups = defaultdict(list)
    for p in profiles:
        groups[p.rescuer].append(p)
    keys = np.random.default_rng(seed).permutation(sorted(groups))
    chosen = []
    for raw in keys:

        group = groups[str(raw)]
        if len(chosen) + len(group) <= cap:
            chosen.extend(group)
    return sorted(chosen, key=lambda p: p.ident)


def cohort_summary(profiles):
    return {
        "profiles": len(profiles),
        "rescuers": len({p.rescuer for p in profiles}),
        "species": {name: sum(p.species == k for p in profiles) for k, name in SPECIES.items()},
        "known_primary_breed": sum(p.breed is not None for p in profiles),
        "distinct_alternate_photo": sum(bool(p.alternative) for p in profiles),
    }


class FeatureEncoder:
    def __init__(self):
        manifest = json.loads((MODEL / "manifest.json").read_text(encoding="utf8"))
        self.manifest = manifest
        assert hashlib.sha256((MODEL / "encoder.onnx").read_bytes()).hexdigest() == manifest["modelSha256"]
        cfg = manifest["preprocessing"]
        self.mean = np.asarray(cfg["mean"], np.float32)
        self.std = np.asarray(cfg["std"], np.float32)
        self.resize = int(cfg["resize"])
        self.crop = int(cfg["crop"])
        assert self.resize == 256 and self.crop == 224 and manifest["dimension"] == 1024
        opts = ort.SessionOptions()
        opts.intra_op_num_threads = 2
        opts.inter_op_num_threads = 1
        self.session = ort.InferenceSession(str(MODEL / "encoder.onnx"), sess_options=opts, providers=["CPUExecutionProvider"])
        self.latencies = []

    def extract(self, source, name):
        _, im = read_image(source, name)
        side = min(im.size)
        x, y = (im.width - side) / 2, (im.height - side) / 2
        offset = (self.resize - self.crop) // 2
        rgb = np.asarray(im.crop((x, y, x+side, y+side)).resize((self.resize, self.resize), Image.Resampling.BICUBIC).crop((offset, offset, offset+self.crop, offset+self.crop)))
        tensor = (((rgb.astype(np.float32) / 255) - self.mean) / self.std).transpose(2, 0, 1)[None]
        t = time.perf_counter()
        emb = unit(self.session.run(None, {"image": tensor})[0])
        self.latencies.append((time.perf_counter() - t) * 1000)
        assert emb.size == 1024 and np.isfinite(emb).all()
        luminance = float(np.dot(rgb.mean(axis=(0,1)), [0.2126, 0.7152, 0.0722]))
        return Feature(hist(rgb).astype(np.float32), emb, luminance)


def query_seed(*args):
    return int.from_bytes(hashlib.blake2s("|".join(map(str, (SEED, *args))).encode(), digest_size=8).digest(), "little")


def common_development_colors(profiles):
    frequencies = {i: sum(bool(p.colors & (1 << (i-1))) for p in profiles) / len(profiles) for i in range(1, 8)}
    common = {i for i, freq in frequencies.items() if freq >= .20}
    mask = sum(1 << (i-1) for i in common)
    return mask, frequencies


def color_relevance(query, candidates):
    masks = np.array([p.colors for p in candidates], np.int64)
    return BITCOUNTS[masks & query.colors] / BITCOUNTS[masks | query.colors]


def candidate_pool(query, available, size, split, purpose):
    assert len(available) > 0
    rng = np.random.default_rng(query_seed(split, purpose, size, query.ident))
    ids = rng.choice(len(available), size=min(size, len(available)), replace=False)
    return sorted((available[int(i)] for i in ids), key=lambda p: p.ident)


def ranking_orders(query, candidates, feature, features, split, size, purpose):
    h = np.stack([features[p.ident].histogram for p in candidates])
    e = np.stack([features[p.ident].embedding for p in candidates])
    color = np.minimum(h, feature.histogram).sum(axis=1)
    cosine = (e @ feature.embedding + 1) / 2
    result = {}
    for alpha in ALPHAS:
        rank = np.argsort(-(alpha * cosine + (1-alpha) * color), kind="stable")
        result[str(alpha)] = [rank]
    result["random"] = [np.random.default_rng(query_seed(split, purpose, size, query.ident, "random", i)).permutation(len(candidates)) for i in range(RANDOM_REPEATS)]
    return result


def mean_or_none(values):
    a = np.array(values, dtype=float)
    return float(a[np.isfinite(a)].mean()) if np.isfinite(a).any() else None


def group_bootstrap_differences(scores, query_rescuers, baseline):
    reference = np.asarray(scores[baseline], dtype=float)
    eligible = np.isfinite(reference)
    if not eligible.any():
        return {}
    groups, group = np.unique(np.asarray(query_rescuers)[eligible], return_inverse=True)
    counts = np.bincount(group)
    rng = np.random.default_rng(query_seed("bootstrap", baseline))
    draws = rng.integers(0, len(groups), size=(BOOTSTRAP_REPEATS, len(groups)))
    denominator = counts[draws].sum(axis=1)
    results = {}
    for method in METHODS:
        if method == baseline:
            continue
        values = np.asarray(scores[method], dtype=float)
        assert np.array_equal(np.isfinite(values), eligible)
        differences = (values - reference)[eligible]
        sums = np.bincount(group, weights=differences)
        replicate = sums[draws].sum(axis=1) / denominator
        results[method] = {
            "delta": float(differences.mean()),
            "lo95": float(np.quantile(replicate, .025)),
            "hi95": float(np.quantile(replicate, .975)),
            "query_groups": len(groups),
            "replicates": BOOTSTRAP_REPEATS,
        }
    return results


def subset_metrics(n, p, breed, mask):
    a, b, c = np.asarray(n), np.asarray(p), np.asarray(breed)
    eligible = mask & np.isfinite(a)
    return {
        "queries": int(mask.sum()), "ndcg_support": int(eligible.sum()),
        "ndcg3": mean_or_none(a[mask]), "precision3_all": mean_or_none(b[mask]),
        "precision3_eligible": mean_or_none(b[eligible]), "breed_ndcg_support": int((mask & np.isfinite(c)).sum()),
        "breed_ndcg3": mean_or_none(c[mask]),
    }


def evaluate_pool(queries, gallery, features, common_mask, size, split, selected=None):
    by_species = {s: [p for p in gallery if p.species == s] for s in SPECIES}
    assert not ({p.ident for p in queries} & {p.ident for p in gallery})
    assert not ({p.rescuer for p in queries} & {p.rescuer for p in gallery})
    scores = {m: [] for m in METHODS}
    precisions = {m: [] for m in METHODS}
    breed_scores = {m: [] for m in METHODS}
    covered = {m: [set() for _ in range(RANDOM_REPEATS if m == "random" else 1)] for m in METHODS}
    species, uncommon, low_light, rescuers = [], [], [], []
    counts = Counter()
    miss = Counter()
    error_cases = []

    for q in queries:
        available = by_species[q.species]
        if not available:
            counts["no_candidates"] += 1
            continue
        candidates = candidate_pool(q, available, size, split, "coat")
        assert all(p.ident != q.ident and p.rescuer != q.rescuer for p in candidates)
        k = min(3, len(candidates))
        if k < 3:
            counts["fewer_than_three_candidates"] += 1
        if len(candidates) < size:
            counts["smaller_than_requested_pool"] += 1
        rel = color_relevance(q, candidates)
        ideal = float(np.sort(rel)[::-1][:k] @ DISCOUNTS[:k])
        if ideal == 0:
            counts["zero_ideal"] += 1
        breed_rel = np.asarray([q.breed is not None and p.breed == q.breed for p in candidates], dtype=float)
        breed_ideal = float(np.sort(breed_rel)[::-1][:k] @ DISCOUNTS[:k])
        feature = features[q.ident]
        rare = bool(q.colors & ~common_mask)
        dark = feature.luminance < 72
        species.append(q.species)
        uncommon.append(rare)
        low_light.append(dark)
        rescuers.append(q.rescuer)
        rankings = ranking_orders(q, candidates, feature, features, split, size, "coat")
        for method, orders in rankings.items():
            tops = [o[:k] for o in orders]
            n = np.mean([rel[top] @ DISCOUNTS[:k] / ideal for top in tops]) if ideal > 0 else np.nan

            p = np.mean([(rel[top] >= .5).mean() for top in tops])
            b = np.mean([breed_rel[top] @ DISCOUNTS[:k] / breed_ideal for top in tops]) if breed_ideal > 0 else np.nan
            scores[method].append(float(n))
            precisions[method].append(float(p))
            breed_scores[method].append(float(b))
            for j, top in enumerate(tops):
                covered[method][j].update(candidates[int(i)].ident for i in top)
        if selected is not None and bool((rel >= .5).any()):
            counts["possible_precision_positive"] += 1
            ranked = rankings[selected][0][:k]
            if not (rel[ranked] >= .5).any():
                miss["all"] += 1
                miss[SPECIES[q.species]] += 1
                if rare: miss["contains_uncommon_color"] += 1
                if dark: miss["low_luminance"] += 1
                # Image references remain private; only candidate cases are retained for analysis.
                error_cases.append({
                    "query": q.first,
                    "chosen": candidates[int(ranked[0])].first,
                    "oracle": candidates[int(np.argmax(rel))].first,
                    "rare": rare, "dark": dark, "species": SPECIES[q.species],
                    "top_relevance": float(rel[ranked[0]]),
                    "best_relevance": float(rel.max()),
                    "ndcg": float(scores[selected][-1]),
                })
    species = np.asarray(species)
    uncommon = np.asarray(uncommon, dtype=bool)
    low_light = np.asarray(low_light, dtype=bool)
    all_mask = np.ones(len(species), dtype=bool)
    subsets = {"all": all_mask, "dog": species == 1, "cat": species == 2, "common_only": ~uncommon,
               "contains_uncommon_color": uncommon, "low_luminance": low_light}
    summary = {}
    for method in METHODS:
        summary[method] = subset_metrics(scores[method], precisions[method], breed_scores[method], all_mask)
        summary[method]["coverage"] = float(np.mean([len(s) / max(len(gallery), 1) for s in covered[method]]))
        summary[method]["subgroups"] = {key: subset_metrics(scores[method], precisions[method], breed_scores[method], mask) for key, mask in subsets.items() if key != "all"}
    summary_result = {
        "candidate_size": size, "queries_requested": len(queries), "gallery_profiles": len(gallery),
        "queries_scored": len(species), "counts": dict(counts),
        "metrics": summary,
        "paired_ndcg_vs_color": group_bootstrap_differences(scores, rescuers, "0"),
        "paired_ndcg_vs_random": group_bootstrap_differences(scores, rescuers, "random"),
    }
    if selected is not None:
        summary_result["selected_zero_precision_when_possible"] = dict(miss)
    return summary_result, error_cases


def choose_alpha(development):
    metrics = development["metrics"]
    best = max(ALPHAS, key=lambda a: (metrics[str(a)]["ndcg3"], -a))
    best_value = metrics[str(best)]["ndcg3"]
    color_value = metrics["0"]["ndcg3"]
    if best_value-color_value <= .01:
        selected = 0
        reason = "Development gain over color was at most 0.01 nDCG."
    elif development["paired_ndcg_vs_color"][str(best)]["lo95"] <= 0:
        selected = 0
        reason = "Development paired interval for the best method did not exclude zero improvement over color."
    else:
        # Prefer pure encoder over a practically tied hybrid; smaller alpha first among hybrids.
        selected = next(a for a in [1, .25, .5, .75] if best_value-metrics[str(a)]["ndcg3"] <= .005)
        reason = "Development visual contribution cleared the practical gain and paired interval rules; simplest method within 0.005 of best."
    return {"alpha": selected, "best_dev_alpha": best, "best_dev_ndcg3": best_value, "color_dev_ndcg3": color_value, "selected_dev_ndcg3": metrics[str(selected)]["ndcg3"], "rule": reason}


def secondary_views(queries, gallery, features, alternate, size):
    by_species = {s: [p for p in gallery if p.species == s] for s in SPECIES}
    scores = {method: [] for method in METHODS}
    species = []
    for q in queries:
        if q.ident not in alternate:
            continue
        available = by_species[q.species]
        if not available:
            continue
        distractors = candidate_pool(q, available, size-1, "final", "independent_view")
        candidates = sorted([q, *distractors], key=lambda p: p.ident)
        target = next(i for i, p in enumerate(candidates) if p.ident == q.ident)
        rankings = ranking_orders(q, candidates, alternate[q.ident], features, "final", size, "independent_view")
        species.append(q.species)
        for method, orders in rankings.items():
            ranks = np.array([int(np.where(order == target)[0][0]) + 1 for order in orders])
            scores[method].append([float((ranks == 1).mean()), float((ranks <= 3).mean()), float((1 / ranks).mean())])
    species = np.asarray(species)
    result = {}
    for method, values in scores.items():
        a = np.asarray(values, dtype=float).reshape(-1, 3)
        group = { "all": np.ones(len(a), bool), "dog": species==1, "cat": species==2 }
        result[method] = {}
        for name, mask in group.items():
            result[method][name] = {
                "queries": int(mask.sum()),
                "recall1": float(a[mask,0].mean()) if mask.any() else None,
                "recall3": float(a[mask,1].mean()) if mask.any() else None,
                "mrr": float(a[mask,2].mean()) if mask.any() else None,
            }
    return {"candidate_size": size, "queries_with_distinct_alternate": len(species), "metrics": result}


def private_review(source, audit, errors, directory):
    """Temporary review sheets, exclusively outside the project."""
    path = Path(directory).resolve()
    if path.is_relative_to(ROOT.resolve()):
        raise ValueError("Private image review must stay outside the public project.")
    path.mkdir(parents=True, exist_ok=True)

    def draw_image(sheet, name, x, y, size):
        _, image = read_image(source, name)
        image.thumbnail(size)
        sheet.paste(image, (x+(size[0]-image.width)//2, y+(size[1]-image.height)//2))

    pairs = []
    for kind, examples in audit.items():
        for a,b,dh,vh,mae in examples:
            pairs.append((kind,a,b,dh,vh,mae))
    if pairs:
        sheet = Image.new("RGB", (760,len(pairs)*242), "#f8f6f0")
        draw = ImageDraw.Draw(sheet)
        for i,(kind,a,b,dh,vh,mae) in enumerate(pairs):
            y = i*242
            draw.text((10,y+5), f"{kind} near pair {i+1} (h={dh}, v={vh}, RGB MAE={mae:.1f})", fill="#17342b")
            draw_image(sheet,a,10,y+26,(360,205))
            draw_image(sheet,b,390,y+26,(360,205))
        sheet.save(path/"duplicate-review-private.jpg", quality=85)
    chosen = []
    used = set()
    for predicate in [lambda e:e["dark"], lambda e:e["rare"], lambda e:e["species"]=="cat", lambda e:e["species"]=="dog", lambda e:True]:
        options = [e for e in errors if predicate(e) and e["query"] not in used]
        for e in sorted(options, key=lambda e:(e["ndcg"],-e["best_relevance"]))[:2]:
            chosen.append(e);used.add(e["query"])
    if chosen:
        sheet = Image.new("RGB", (960,len(chosen)*240), "#f8f6f0")
        draw = ImageDraw.Draw(sheet)
        for i,e in enumerate(chosen):
            y=i*240
            draw.text((10,y+5), f"Failure {i+1} | {e['species']} | uncommon={e['rare']} dark={e['dark']} | top={e['top_relevance']:.2f}, ideal={e['best_relevance']:.2f}", fill="#17342b")
            for x, field, label in [(0,"query","Query"),(320,"chosen","Top returned"),(640,"oracle","Best coat overlap")]:
                draw.text((x+10,y+23),label,fill="#17342b")
                draw_image(sheet,e[field],x+10,y+40,(300,190))

        sheet.save(path/"retrieval-review-private.jpg", quality=85)
    return {"duplicate_pairs_reviewed_later": len(pairs), "retrieval_cases_reviewed_later": len(chosen)}


def primary_evaluation(data_path, cap=0, audit_directory=None):
    wall_start = time.perf_counter()
    cpu_start = time.process_time()
    with TrainingSource(data_path) as source:
        rows, color_names, breeds, metadata = source_metadata(source)
        profiles, exclusions = filter_profiles(rows, color_names, breeds)
        metadata["eligible_metadata"] = len(profiles)
        del rows
        print(f"Official training rows: {metadata['training_rows']}; metadata-eligible single pets: {len(profiles)}", flush=True)
        kept, counts, clusters, duplicate_audit, scan_seconds, memory_peak = scan_training_photos(source, profiles)
        print(f"Duplicate screen complete; retained {len(kept)} profiles after removal of {clusters['profiles_removed']} duplicate-cluster members.", flush=True)
        sample = cap_by_group(kept, cap, SEED+9)
        development, final = grouped_partition(sample, .70, SEED)
        dq, dg = grouped_partition(development, 1/3, SEED+1)
        fq, fg = grouped_partition(final, 1/3, SEED+2)
        assert not ({p.ident for p in development} & {p.ident for p in final})
        common_mask, prevalence = common_development_colors(development)
        splits = {"development":cohort_summary(development),"final":cohort_summary(final),
                  "development_queries":cohort_summary(dq),"development_gallery":cohort_summary(dg),
                  "final_queries":cohort_summary(fq),"final_gallery":cohort_summary(fg)}
        print("Frozen grouping counts:",json.dumps({k:v["profiles"] for k,v in splits.items()}),flush=True)
        encoder = FeatureEncoder()
        features = {}
        t = time.perf_counter()
        for i,p in enumerate(sample):
            features[p.ident] = encoder.extract(source,p.first)
            if (i+1)%1000==0:
                memory_peak=max(memory_peak,sample_rss_mib())
                print(f"Encoded {i+1}/{len(sample)} first usable training portraits",flush=True)
        encode_seconds = time.perf_counter()-t

        dev = {}
        for size in POOL_SIZES:
            dev[str(size)], _ = evaluate_pool(dq,dg,features,common_mask,size,"development")
        selection = choose_alpha(dev["11"])
        selected = str(selection["alpha"])
        print("Locked selection from development only:",json.dumps(selection),flush=True)

        sealed = {}
        audit_errors = []
        for size in POOL_SIZES:
            sealed[str(size)], errors = evaluate_pool(fq,fg,features,common_mask,size,"final",selected)
            if size==11:
                audit_errors=errors

        alt = {}
        t = time.perf_counter()
        for p in fq:
            if p.alternative:
                alt[p.ident] = encoder.extract(source,p.alternative)
        alternate_seconds = time.perf_counter()-t
        secondary = {str(size):secondary_views(fq,fg,features,alt,size) for size in POOL_SIZES}
        audit_counts = {"duplicate_pairs_reviewed_later":0,"retrieval_cases_reviewed_later":0}
        if audit_directory:
            audit_counts = private_review(source,duplicate_audit,audit_errors,audit_directory)

    return {
        "protocol":"Adoption Prediction historical different-pet coat relevance",
        "seed":SEED,"random_repeats":RANDOM_REPEATS,"bootstrap_repeats":BOOTSTRAP_REPEATS,
        "source":metadata,"metadata_exclusions":exclusions,"photo_scan":counts,"duplicate_clusters":clusters,
        "post_dedup_profiles":len(kept),"cpu_cap_requested":cap,"sampled_profiles":len(sample),
        "splits":splits,"coat_color_prevalence_development":{color_names[k]:v for k,v in prevalence.items()},
        "common_color_rule":"Development prevalence >=20%; query with any uncommon label is uncommon.",
        "selection":selection,"development":dev,"final":sealed,"independent_view":secondary,
        "audit":audit_counts,
        "elapsed_seconds":time.perf_counter()-wall_start,"process_cpu_seconds":time.process_time()-cpu_start,
        "duplicate_scan_seconds":scan_seconds,"first_image_encoding_seconds":encode_seconds,
        "alternate_encoding_seconds":alternate_seconds,
        "mean_cpu_encoder_ms":float(np.mean(encoder.latencies)),
        "observed_peak_rss_mib":max(memory_peak,sample_rss_mib()) or None,
        "model_sha256":encoder.manifest["modelSha256"],
        "gain":"linear graded Jaccard; discount 1/log2(rank+1); zero-ideal excluded from nDCG only",
        "precision_rule":"Jaccard >= 0.5; all scored queries; denominator min(3, candidate pool length)",
        "limitations":[
            "Historical coat annotations are a graded proxy and favor color features. Human visual resemblance remains unmeasured.",
            "Rescuer grouping and conservative duplicate filtering reduce leakage, but repeated identities, shared scenes, pose and photographer bias may remain.",
            "The breed diagnostic uses known non-mixed primary annotation; it does not predict breed.",
            "Independent-view retrieval is same-profile robustness only. Shared backgrounds and multiple animals can affect it.",
            "No donation behavior, financial need, health, personality or adoption speed is inferred."
        ]
    }


def run_adoption(data_path, cap=0, audit_directory=None, output_root=ROOT):
    result = primary_evaluation(data_path,cap,audit_directory)
    root = Path(output_root)
    if cap:
        report = root / 'docs' / 'primary-cap-metrics.json'
        report.parent.mkdir(parents=True,exist_ok=True)
        report.write_text(json.dumps(result,indent=2),encoding='utf8')
    else:
        manifest_path = root / 'public' / 'model' / 'manifest.json'
        manifest = json.loads(manifest_path.read_text(encoding='utf8'))
        if not apply_historical_selection(manifest,result):
            raise ValueError('Primary result and deployment encoder do not match.')
        for directory in ('docs','public'):
            out = root / directory
            out.mkdir(parents=True,exist_ok=True)
            (out/'primary-metrics.json').write_text(json.dumps(result,indent=2),encoding='utf8')
        manifest_path.write_text(json.dumps(manifest,indent=2),encoding='utf8')
    selected=str(result["selection"]["alpha"])
    print("Primary completed",json.dumps({
      "selected_alpha":result["selection"]["alpha"],
      "final_11":{k:{m:v for m,v in result["final"]["11"]["metrics"][k].items() if m!="subgroups"} for k in ("random","0",selected,"1")},
      "source_rows":result["source"]["training_rows"],
      "included_profiles":result["sampled_profiles"],"seconds":result["elapsed_seconds"]
    },indent=2),flush=True)
    return result


if __name__=="__main__":
    parser=argparse.ArgumentParser()
    parser.add_argument("data",type=Path,help="Authorized official Adoption Prediction ZIP or extracted training directory.")
    parser.add_argument("--cap",type=int,default=0,help="Optional approximate whole-rescuer profile cap; 0 uses all eligible profiles.")
    parser.add_argument("--audit-directory",type=Path,help="Optional private review folder outside the published project; never share review images.")
    args=parser.parse_args()
    if args.cap<0:parser.error("--cap must be non-negative")
    run_adoption(args.data,args.cap,args.audit_directory)

