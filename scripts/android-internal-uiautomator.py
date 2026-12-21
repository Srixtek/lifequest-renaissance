#!/usr/bin/env python3
"""Helpers UIAutomator dump pour le smoke Android internal QA."""
from __future__ import annotations

import os
import re
import subprocess
import sys
import time
import xml.etree.ElementTree as ET
from dataclasses import dataclass
from pathlib import Path
from typing import Iterable

DUMP_PATH = '/sdcard/android-internal-ui.xml'
LOCAL_DUMP = '/tmp/android-internal-ui.xml'
ADB_TIMEOUT_S = 35.0
DUMP_SHELL_TIMEOUT_S = 25.0


@dataclass
class Node:
    text: str
    desc: str
    resource_id: str
    bounds: tuple[int, int, int, int]

    @property
    def center(self) -> tuple[int, int]:
        x1, y1, x2, y2 = self.bounds
        return ((x1 + x2) // 2, (y1 + y2) // 2)


class AdbError(RuntimeError):
    pass


def adb(
    *args: str,
    timeout_s: float = ADB_TIMEOUT_S,
    check: bool = False,
) -> subprocess.CompletedProcess[str]:
    try:
        cp = subprocess.run(
            ['adb', *args],
            check=False,
            capture_output=True,
            text=True,
            timeout=timeout_s,
        )
    except subprocess.TimeoutExpired as exc:
        raise AdbError(f'adb timeout ({timeout_s}s): adb {" ".join(args)}') from exc
    if check and cp.returncode != 0:
        err = (cp.stderr or cp.stdout or '').strip()
        raise AdbError(f'adb failed ({cp.returncode}): adb {" ".join(args)} :: {err}')
    return cp


def dump_ui(timeout_s: float = 20.0) -> ET.Element:
    deadline = time.monotonic() + timeout_s
    last_err = ''
    attempt = 0
    while time.monotonic() < deadline:
        attempt += 1
        local = Path(LOCAL_DUMP)
        if local.exists():
            local.unlink()
        dump = adb(
            'shell',
            'uiautomator',
            'dump',
            DUMP_PATH,
            timeout_s=DUMP_SHELL_TIMEOUT_S,
        )
        dump_out = (dump.stdout or '') + (dump.stderr or '')
        if dump.returncode != 0 and 'UI hierchary dumped' not in dump_out and 'hierarchy' not in dump_out.lower():
            last_err = f'uiautomator exit {dump.returncode}: {dump_out.strip()[:200]}'
            time.sleep(0.8)
            continue
        pull = adb('pull', DUMP_PATH, LOCAL_DUMP, timeout_s=DUMP_SHELL_TIMEOUT_S)
        if pull.returncode != 0:
            last_err = f'pull failed: {(pull.stderr or pull.stdout or "").strip()[:200]}'
            time.sleep(0.8)
            continue
        if not local.exists() or local.stat().st_size < 32:
            last_err = 'pulled XML missing or too small'
            time.sleep(0.8)
            continue
        try:
            return ET.parse(LOCAL_DUMP).getroot()
        except ET.ParseError as exc:
            last_err = str(exc)
        time.sleep(0.8)
    raise RuntimeError(f'UIAutomator dump failed after {attempt} attempt(s): {last_err}')


def dump_to(path: str) -> None:
    root = dump_ui(timeout_s=18.0)
    ET.ElementTree(root).write(path, encoding='unicode', xml_declaration=True)


def iter_nodes(root: ET.Element) -> Iterable[Node]:
    for el in root.iter('node'):
        bounds_raw = el.attrib.get('bounds', '')
        m = re.match(r'\[(\d+),(\d+)\]\[(\d+),(\d+)\]', bounds_raw)
        if not m:
            continue
        x1, y1, x2, y2 = map(int, m.groups())
        yield Node(
            text=el.attrib.get('text', '') or '',
            desc=el.attrib.get('content-desc', '') or '',
            resource_id=el.attrib.get('resource-id', '') or '',
            bounds=(x1, y1, x2, y2),
        )


def haystack(root: ET.Element) -> str:
    return '\n'.join(f'{n.text}\t{n.desc}\t{n.resource_id}' for n in iter_nodes(root))


def find_element(root: ET.Element, *, resource_id_suffix: str) -> ET.Element | None:
    for el in root.iter('node'):
        rid = el.attrib.get('resource-id', '') or ''
        if rid.endswith(resource_id_suffix) or resource_id_suffix in rid:
            return el
    return None


def element_accessibility_selected(el: ET.Element) -> bool:
    """État RN accessibilityState.selected → attribut selected sur le nœud UIA."""
    if el.attrib.get('selected', 'false').lower() == 'true':
        return True
    checked = el.attrib.get('checked', 'false').lower() == 'true'
    return checked and el.attrib.get('checkable', 'false').lower() == 'true'


def wait_theme_pick_selected(slug: str, *, timeout_s: float = 30.0) -> None:
    suffix = f'theme-pick-{slug}'
    deadline = time.monotonic() + timeout_s
    while time.monotonic() < deadline:
        root = dump_ui(timeout_s=12.0)
        el = find_element(root, resource_id_suffix=suffix)
        if el is not None and element_accessibility_selected(el):
            return
        time.sleep(1.2)
    raise RuntimeError(f'theme pick {slug!r} not selected (accessibility selected/checked)')


def assert_theme_pick_selected(slug: str, *, timeout_s: float = 25.0) -> None:
    wait_theme_pick_selected(slug, timeout_s=timeout_s)


def find_node(root: ET.Element, *, text: str | None = None, resource_id: str | None = None, desc: str | None = None) -> Node | None:
    for node in iter_nodes(root):
        if text is not None and node.text == text:
            return node
        if desc is not None and node.desc == desc:
            return node
        if resource_id is not None and node.resource_id.endswith(resource_id):
            return node
    return None


def find_node_contains(root: ET.Element, needle: str) -> Node | None:
    for node in iter_nodes(root):
        if needle in node.text or needle in node.desc:
            return node
    return None


def tap_node(node: Node) -> None:
    x, y = node.center
    adb('shell', 'input', 'tap', str(x), str(y), check=True)


def wait_for(
    *,
    timeout_s: float = 45.0,
    text: str | None = None,
    resource_id: str | None = None,
    desc: str | None = None,
    contains: str | None = None,
) -> Node:
    deadline = time.monotonic() + timeout_s
    while time.monotonic() < deadline:
        remaining = max(4.0, deadline - time.monotonic())
        root = dump_ui(timeout_s=min(12.0, remaining))
        node = None
        if contains:
            node = find_node_contains(root, contains)
        if node is None:
            node = find_node(root, text=text, resource_id=resource_id, desc=desc)
        if node:
            return node
        time.sleep(1.0)
    label = contains or text or resource_id or desc or '?'
    raise RuntimeError(f'UI assertion timeout: missing {label}')


def wait_for_any(texts: list[str], *, timeout_s: float = 45.0) -> str:
    deadline = time.monotonic() + timeout_s
    while time.monotonic() < deadline:
        remaining = max(4.0, deadline - time.monotonic())
        root = dump_ui(timeout_s=min(12.0, remaining))
        hay = haystack(root)
        for label in texts:
            if label in hay:
                return label
        time.sleep(1.0)
    raise RuntimeError(f'UI assertion timeout: none of {texts}')


def assert_texts_present(texts: list[str], root: ET.Element | None = None) -> None:
    root = root or dump_ui()
    hay = haystack(root)
    missing = [t for t in texts if t not in hay]
    if missing:
        raise RuntimeError(f'Missing UI texts: {missing}')


def assert_any_present(texts: list[str], root: ET.Element | None = None) -> None:
    root = root or dump_ui()
    hay = haystack(root)
    if not any(t in hay for t in texts):
        raise RuntimeError(f'Missing UI texts (any of): {texts}')


TAB_LABELS = {
    'camp': 'Accueil',
    'habits': 'Habitudes',
    'objectives': 'Objectifs',
    'journal': 'Journal',
    'stats': 'Bilan',
    'goals': 'Quêtes',
    'adventure': 'Royaume',
    'character': 'Héros',
}

HABIT_HUB_CATEGORIES = ('vape', 'alcool', 'sport', 'proches', 'sans_ecran', 'porn', 'divers')

HABIT_HUB_LABELS: dict[str, str] = {
    'vape': 'Vape',
    'alcool': 'Alcool',
    'sport': 'Sport',
    'proches': 'Proches',
    'sans_ecran': 'Sans écran',
    'porn': 'Pornographie',
    'divers': 'Divers',
}

DEFAULT_ANDROID_PACKAGE = 'lifequest.renaissance.internalqa'


def habit_hub_marker(hay: str, category_id: str) -> bool:
    """RN testID / accessibilityLabel dans la hiérarchie Android."""
    dash = f'habit-hub-{category_id}'
    week_row = f'habit-week-row-{category_id}'
    under = dash.replace('-', '_')
    week_under = week_row.replace('-', '_')
    tracker = f'habit-tracker-{category_id}'.replace('-', '_')
    if dash in hay or under in hay or week_row in hay or week_under in hay or tracker in hay:
        return True
    label = HABIT_HUB_LABELS.get(category_id, '')
    return bool(label and label in hay)


def deep_link(path: str) -> None:
    pkg = os.environ.get('ANDROID_INTERNAL_PACKAGE', DEFAULT_ANDROID_PACKAGE)
    slug = path.lstrip('/')
    adb(
        'shell',
        'am',
        'start',
        '-a',
        'android.intent.action.VIEW',
        '-d',
        f'lifequest://{slug}',
        '-p',
        pkg,
    )
    time.sleep(4.0)


def tracker_marker(hay: str, category_id: str) -> bool:
    if category_id == 'sport':
        return (
            'habit-tracker-sport-metrics' in hay
            or 'habit_tracker_sport_metrics' in hay
            or 'habit-tracker-sport-experience' in hay
            or 'habit_tracker_sport_experience' in hay
            or 'habit-tracker-sport-actions' in hay
            or 'habit_tracker_sport_actions' in hay
        )
    if category_id == 'proches':
        if 'habit-tracker-proches-loading' in hay or 'Chargement du suivi proches' in hay:
            return False
        return (
            'habit-tracker-proches-metrics' in hay
            or 'habit_tracker_proches_metrics' in hay
            or 'habit-tracker-proches-experience' in hay
            or 'habit_tracker_proches_experience' in hay
            or 'Déclarer un appel' in hay
            or 'Appels (sem.)' in hay
        )
    if category_id == 'divers':
        if 'habit-tracker-divers-loading' in hay or 'Chargement des petites activités' in hay:
            return False
        return (
            'habit-tracker-divers-metrics' in hay
            or 'habit_tracker_divers_metrics' in hay
            or 'habit-tracker-divers-experience' in hay
            or 'habit_tracker_divers_experience' in hay
            or 'habit-tracker-divers-actions' in hay
            or 'habit_tracker_divers_actions' in hay
            or 'Choisir une activité' in hay
            or 'Nouvelle activité' in hay
        )
    if category_id == 'sans_ecran':
        return (
            'habit-tracker-sans_ecran-experience' in hay
            or 'habit_tracker_sans_ecran_experience' in hay
            or 'habit-tracker-sans_ecran-timer' in hay
            or 'habit_tracker_sans_ecran_timer' in hay
        )
    dash = f'habit-tracker-{category_id}'
    under = dash.replace('-', '_')
    return dash in hay or under in hay


def verify_habit_category(category_id: str) -> bool:
    deep_link(f'habits?category={category_id}')
    root = dump_ui(timeout_s=15.0)
    hay = haystack(root)
    return tracker_marker(hay, category_id)


def wait_tracker_ready(category_id: str, timeout_s: float = 90.0) -> bool:
    deadline = time.time() + timeout_s
    while time.time() < deadline:
        root = dump_ui(timeout_s=15.0)
        if tracker_marker(haystack(root), category_id):
            return True
        time.sleep(2.5)
    return False


def daily_missions_ready(hay: str) -> bool:
    if 'daily-missions-loading' in hay or 'daily_missions_loading' in hay:
        return False
    markers = (
        'daily-missions-accept-progress',
        'daily_missions_accept_progress',
        'daily-missions-block',
        'daily_missions_block',
        'Aucune mission proposée',
        'acceptées',
        'Disponible',
        'Disponibles',
    )
    return any(m in hay for m in markers)


def wait_daily_missions_ready(timeout_s: float = 240.0) -> bool:
    deadline = time.time() + timeout_s
    loops = 0
    scroll_reset_camp_top(max_swipes=8)
    while time.time() < deadline:
        root = dump_ui(timeout_s=15.0)
        hay = haystack(root)
        if daily_missions_ready(hay):
            return True
        if 'daily-missions-retry' in hay or 'daily_missions_retry' in hay:
            try:
                node = wait_for(resource_id='daily-missions-retry', timeout_s=4.0)
                tap_node(node)
            except RuntimeError:
                pass
        if 'daily-missions-unavailable' in hay or 'daily_missions_unavailable' in hay:
            deep_link('camp?qaEnsureAccueilMissions=1&qaRestoreNonce=daily-warm')
        loops += 1
        if loops % 4 == 0:
            scroll_reset_camp_top(max_swipes=6)
        elif loops % 2 == 0:
            scroll_down_content()
            time.sleep(0.4)
            scroll_reset_camp_top(max_swipes=4)
        time.sleep(2.5)
    return False


# Vérifiés ensuite dans android-internal-smoke.sh via wait_category_tracker_ready + PNG.
_DEFERRED_HABIT_TRACKER_CAPTURE = frozenset({'proches', 'divers', 'sans_ecran'})


def assert_habit_trackers() -> None:
    """Ouvre chaque catégorie depuis le hub (deep link) et vérifie l'écran tracker."""
    # Même ordre que android-internal-smoke.sh (sport / trackers lents en tête).
    visit_order = ('sport', 'vape', 'alcool', 'proches', 'sans_ecran', 'porn', 'divers')
    missing: list[str] = []
    for cat in visit_order:
        if cat in _DEFERRED_HABIT_TRACKER_CAPTURE:
            continue
        deep_link(f'habits?category={cat}')
        if cat in ('sport', 'proches', 'divers', 'sans_ecran'):
            if cat == 'sport':
                budget = 180.0
                retry = 75.0
            elif cat == 'proches':
                budget = 180.0
                retry = 90.0
            elif cat == 'divers':
                budget = 120.0
                retry = 90.0
            else:
                budget = 90.0
                retry = 60.0
            ok = wait_tracker_ready(cat, timeout_s=budget)
            if not ok:
                deep_link(f'habits?category={cat}')
                ok = wait_tracker_ready(cat, timeout_s=retry)
        else:
            ok = wait_tracker_ready(cat, timeout_s=45.0)
            if not ok:
                root = dump_ui(timeout_s=15.0)
                ok = tracker_marker(haystack(root), cat)
        if not ok:
            missing.append(cat)
    deep_link('habits')
    if missing:
        raise RuntimeError(f'Missing habit tracker screens: {missing}')


def read_screen_size(root: ET.Element) -> tuple[int, int]:
    best = (1080, 1920)
    for node in iter_nodes(root):
        x1, y1, x2, y2 = node.bounds
        if x1 == 0 and y1 == 0 and x2 >= 280 and y2 >= 480:
            return x2, y2
    return best


def vertical_swipe(*, top_frac: float = 0.3, bottom_frac: float = 0.72, duration_ms: int = 420) -> None:
    """Swipe scroll relatif à la résolution émulateur (ex. 320×640 en CI)."""
    root = dump_ui(timeout_s=8.0)
    w, h = read_screen_size(root)
    x = w // 2
    y_from = int(h * bottom_frac)
    y_to = int(h * top_frac)
    adb(
        'shell',
        'input',
        'swipe',
        str(x),
        str(y_from),
        str(x),
        str(y_to),
        str(duration_ms),
        check=True,
    )
    time.sleep(0.85)


def assert_habit_hub(*, timeout_s: float = 50.0) -> None:
    """7 habitudes — accumule les repères sur plusieurs dumps (scroll vertical)."""
    deadline = time.monotonic() + timeout_s
    found: set[str] = set()
    scrolls = 0
    max_scrolls = 18
    while time.monotonic() < deadline:
        root = dump_ui(timeout_s=min(12.0, deadline - time.monotonic()))
        hay = haystack(root)
        for cat in HABIT_HUB_CATEGORIES:
            if habit_hub_marker(hay, cat):
                found.add(cat)
        if len(found) == len(HABIT_HUB_CATEGORIES):
            return
        if scrolls >= max_scrolls:
            break
        scroll_down_habits()
        scrolls += 1
    if 'divers' not in found and verify_habit_category('divers'):
        found.add('divers')
        deep_link('habits')
    if len(found) == len(HABIT_HUB_CATEGORIES):
        deep_link('habits')
        return
    missing = [c for c in HABIT_HUB_CATEGORIES if c not in found]
    raise RuntimeError(f'Missing habit hub markers after scroll: {missing}')


def find_tab_node(root: ET.Element, suffix: str) -> Node | None:
    token = f'tab-{suffix}'.replace('-', '_')
    for node in iter_nodes(root):
        if token in node.resource_id or f'tab-{suffix}' in node.resource_id:
            return node
        if node.desc == TAB_LABELS.get(suffix, ''):
            return node
        if node.text == TAB_LABELS.get(suffix, ''):
            return node
    return None


def tap_tab(suffix: str) -> None:
    deadline = time.monotonic() + 12.0
    while time.monotonic() < deadline:
        root = dump_ui(timeout_s=10.0)
        node = find_tab_node(root, suffix)
        if node:
            tap_node(node)
            time.sleep(2.0)
            return
        time.sleep(0.8)
    label = TAB_LABELS.get(suffix, suffix)
    node = wait_for(text=label, timeout_s=40.0)
    tap_node(node)
    time.sleep(2.0)


SCROLL_VIEW_MARKERS = (
    'habit-hub-scroll',
    'lifestyle-camp-scroll',
    'lifestyle-settings-appearance-scroll',
    'lifestyle-settings-scroll',
)


def _swipe_within_bounds(bounds: tuple[int, int, int, int], *, duration_ms: int = 450) -> None:
    x1, y1, x2, y2 = bounds
    x = (x1 + x2) // 2
    y_from = y2 - max(24, (y2 - y1) // 5)
    y_to = y1 + max(24, (y2 - y1) // 5)
    adb('shell', 'input', 'swipe', str(x), str(y_from), str(x), str(y_to), str(duration_ms), check=True)
    time.sleep(0.9)


def scroll_down() -> None:
    """Scroll vertical (camp / quêtes dans TabScrollView)."""
    vertical_swipe(top_frac=0.28, bottom_frac=0.78, duration_ms=380)


def scroll_down_named_scroll_view() -> bool:
    """Swipe dans un ScrollView repéré par testID (hub habits, Paramètres Lifestyle)."""
    root = dump_ui(timeout_s=8.0)
    for node in iter_nodes(root):
        rid = node.resource_id
        if any(marker in rid for marker in SCROLL_VIEW_MARKERS):
            _swipe_within_bounds(node.bounds)
            return True
    return False


def scroll_up_within_bounds(bounds: tuple[int, int, int, int], *, duration_ms: int = 450) -> None:
    x1, y1, x2, y2 = bounds
    x = (x1 + x2) // 2
    y_from = y1 + max(24, (y2 - y1) // 5)
    y_to = y2 - max(24, (y2 - y1) // 5)
    adb('shell', 'input', 'swipe', str(x), str(y_from), str(x), str(y_to), str(duration_ms), check=True)
    time.sleep(0.9)


def scroll_up_named_scroll_view() -> bool:
    """Glisse vers le bas pour ramener le contenu repoussé au-dessus du viewport (Paramètres)."""
    root = dump_ui(timeout_s=8.0)
    for node in iter_nodes(root):
        rid = node.resource_id
        if any(marker in rid for marker in SCROLL_VIEW_MARKERS):
            scroll_up_within_bounds(node.bounds)
            return True
    return False


def scroll_down_content() -> None:
    if not scroll_down_named_scroll_view():
        scroll_down()


def scroll_up_content() -> None:
    if not scroll_up_named_scroll_view():
        vertical_swipe(top_frac=0.22, bottom_frac=0.78, duration_ms=380)


def scroll_reset_settings_top(*, max_swipes: int = 10) -> None:
    for _ in range(max_swipes):
        scroll_up_content()
        time.sleep(0.35)


def scroll_reset_camp_top(*, max_swipes: int = 12) -> None:
    for _ in range(max_swipes):
        scroll_up_content()
        time.sleep(0.35)


def scroll_until_testid(suffix: str, max_swipes: int = 8) -> None:
    """Scroll vertical jusqu’à ce qu’un resource-id (suffix) apparaisse dans la hiérarchie."""
    for _ in range(max_swipes):
        root = dump_ui(timeout_s=10.0)
        if find_node(root, resource_id=suffix):
            return
        scroll_down_content()
        time.sleep(0.6)
    raise RuntimeError(f'testID {suffix} introuvable après {max_swipes} scroll(s)')


def scroll_until_contains(needle: str, max_swipes: int = 10) -> None:
    """Scroll jusqu’à ce qu’un libellé apparaisse (Paramètres longs, sections repoussées)."""
    for _ in range(max_swipes):
        root = dump_ui(timeout_s=10.0)
        if needle in haystack(root):
            return
        scroll_down_content()
        time.sleep(0.6)
    raise RuntimeError(f'UI « {needle} » introuvable après {max_swipes} scroll(s)')


def scroll_down_habits() -> None:
    """Scroll contenu Habitudes — zone scrollable hub (résolution-agnostique)."""
    if not scroll_down_named_scroll_view():
        vertical_swipe(top_frac=0.22, bottom_frac=0.68, duration_ms=450)
        vertical_swipe(top_frac=0.22, bottom_frac=0.68, duration_ms=450)


def input_text(text: str) -> None:
    safe = text.replace(' ', '%s')
    adb('shell', 'input', 'text', safe, check=True)
    time.sleep(0.4)


def paste_into_testid(suffix: str, text: str, timeout_s: float = 30.0) -> None:
    """Remplit un testID via saisie ADB native puis blur (Field sync onBlur → RN state)."""
    fill_testid(suffix, text, blur_suffix='lifestyle-journal-note-day-hint', timeout_s=timeout_s)


def read_testid_text(suffix: str, timeout_s: float = 15.0) -> str:
    node = wait_for(resource_id=suffix, timeout_s=timeout_s)
    return (node.text or '').strip()


def fill_testid(
    suffix: str,
    text: str,
    blur_suffix: str | None = None,
    timeout_s: float = 30.0,
) -> None:
    node = wait_for(resource_id=suffix, timeout_s=timeout_s)
    tap_node(node)
    time.sleep(0.3)
    for _ in range(12):
        adb('shell', 'input', 'keyevent', '67')
    safe = text.replace(' ', '%s')
    adb('shell', 'input', 'text', safe, check=True)
    time.sleep(0.45)
    if blur_suffix:
        try:
            blur = wait_for(resource_id=blur_suffix, timeout_s=10.0)
            tap_node(blur)
        except RuntimeError:
            pass
    time.sleep(0.35)


def read_lifestyle_points(timeout_s: float = 20.0) -> int:
    """Lit le solde ★ via testID / a11y — remonte le scroll si l'en-tête est hors écran."""
    deadline = time.monotonic() + timeout_s
    pat = re.compile(r'Points motivation (\d+)')
    star_pat = re.compile(r'★\s*(\d+)')
    passes = 0
    while time.monotonic() < deadline:
        root = dump_ui(timeout_s=min(12.0, deadline - time.monotonic()))
        for node in iter_nodes(root):
            rid = node.resource_id
            if rid.endswith('lifestyle-points-total-text') and node.text:
                m = star_pat.search(node.text)
                if m:
                    return int(m.group(1))
            if rid.endswith('lifestyle-points-total') and node.desc:
                m = pat.search(node.desc)
                if m:
                    return int(m.group(1))
        for node in iter_nodes(root):
            for hay in (node.desc, node.text):
                if not hay:
                    continue
                m = pat.search(hay)
                if m:
                    return int(m.group(1))
                m2 = star_pat.search(hay)
                if m2:
                    return int(m2.group(1))
        passes += 1
        if passes <= 8:
            scroll_up_content()
        time.sleep(0.8)
    raise RuntimeError('Points motivation introuvables dans la hiérarchie UI')


def assert_absent_contains(fragment: str) -> None:
    root = dump_ui(timeout_s=10.0)
    hay = haystack(root).lower()
    if fragment.lower() in hay:
        raise RuntimeError(f'Texte interdit encore visible: {fragment!r}')


def assert_testid_text(suffix: str, expected: str, *, timeout_s: float = 30.0) -> None:
    node = wait_for(resource_id=suffix, timeout_s=timeout_s)
    hay = f'{node.text or ""} {node.desc or ""}'
    if expected not in hay:
        raise RuntimeError(f'testID {suffix!r} text {hay!r} — attendu fragment {expected!r}')


def main() -> int:
    cmd = sys.argv[1]
    if cmd == 'wait':
        wait_for(text=sys.argv[2], timeout_s=float(sys.argv[3]) if len(sys.argv) > 3 else 45.0)
        return 0
    if cmd == 'wait-contains':
        timeout = 45.0
        if len(sys.argv) > 3 and sys.argv[-1].replace('.', '', 1).isdigit():
            timeout = float(sys.argv[-1])
        label = sys.argv[2] if len(sys.argv) <= 3 or not sys.argv[-1].replace('.', '', 1).isdigit() else sys.argv[2]
        wait_for(contains=label, timeout_s=timeout)
        return 0
    if cmd == 'wait-any':
        labels = sys.argv[2:-1] if len(sys.argv) > 3 and sys.argv[-1].replace('.', '', 1).isdigit() else sys.argv[2:]
        timeout = 45.0
        if len(sys.argv) > 3 and sys.argv[-1].replace('.', '', 1).isdigit():
            timeout = float(sys.argv[-1])
            labels = sys.argv[2:-1]
        found = wait_for_any(labels, timeout_s=timeout)
        print(found)
        return 0
    if cmd == 'tap-text':
        node = wait_for(text=sys.argv[2])
        tap_node(node)
        return 0
    if cmd == 'tap-contains':
        timeout = 45.0
        if len(sys.argv) > 3 and sys.argv[3].replace('.', '', 1).isdigit():
            timeout = float(sys.argv[3])
        node = wait_for(contains=sys.argv[2], timeout_s=timeout)
        tap_node(node)
        return 0
    if cmd == 'wait-testid':
        suffix = sys.argv[2]
        timeout = float(sys.argv[3]) if len(sys.argv) > 3 else 45.0
        wait_for(resource_id=suffix, timeout_s=timeout)
        return 0
    if cmd == 'assert-absent-contains':
        assert_absent_contains(sys.argv[2])
        return 0
    if cmd == 'assert-testid-text':
        suffix = sys.argv[2]
        expected = sys.argv[3]
        timeout = float(sys.argv[4]) if len(sys.argv) > 4 else 30.0
        assert_testid_text(suffix, expected, timeout_s=timeout)
        return 0
    if cmd == 'tap-testid':
        suffix = sys.argv[2]
        timeout = 45.0
        if len(sys.argv) > 3 and sys.argv[3].replace('.', '', 1).isdigit():
            timeout = float(sys.argv[3])
        node = wait_for(resource_id=suffix, timeout_s=timeout)
        tap_node(node)
        return 0
    if cmd == 'tap-tab':
        tap_tab(sys.argv[2])
        return 0
    if cmd == 'scroll-down':
        scroll_down_content()
        return 0
    if cmd == 'scroll-up':
        scroll_up_content()
        return 0
    if cmd == 'scroll-reset-settings':
        max_swipes = int(sys.argv[2]) if len(sys.argv) > 2 else 10
        scroll_reset_settings_top(max_swipes=max_swipes)
        return 0
    if cmd == 'scroll-until-testid':
        suffix = sys.argv[2]
        max_swipes = int(sys.argv[3]) if len(sys.argv) > 3 else 8
        scroll_until_testid(suffix, max_swipes=max_swipes)
        return 0
    if cmd == 'scroll-until-contains':
        needle = sys.argv[2]
        max_swipes = int(sys.argv[3]) if len(sys.argv) > 3 else 10
        scroll_until_contains(needle, max_swipes=max_swipes)
        return 0
    if cmd == 'scroll-camp-top':
        max_swipes = int(sys.argv[2]) if len(sys.argv) > 2 else 12
        scroll_reset_camp_top(max_swipes=max_swipes)
        return 0
    if cmd == 'input-text':
        input_text(sys.argv[2])
        return 0
    if cmd == 'paste-into-testid':
        suffix = sys.argv[2]
        payload = sys.argv[3]
        timeout = float(sys.argv[4]) if len(sys.argv) > 4 else 30.0
        paste_into_testid(suffix, payload, timeout_s=timeout)
        return 0
    if cmd == 'fill-testid':
        suffix = sys.argv[2]
        payload = sys.argv[3]
        blur = sys.argv[4] if len(sys.argv) > 4 else None
        timeout = float(sys.argv[5]) if len(sys.argv) > 5 else 30.0
        fill_testid(suffix, payload, blur_suffix=blur, timeout_s=timeout)
        return 0
    if cmd == 'read-testid-text':
        suffix = sys.argv[2]
        timeout = float(sys.argv[3]) if len(sys.argv) > 3 else 15.0
        print(read_testid_text(suffix, timeout_s=timeout))
        return 0
    if cmd == 'read-points':
        pts = read_lifestyle_points(timeout_s=float(sys.argv[2]) if len(sys.argv) > 2 else 20.0)
        print(pts)
        return 0
    if cmd == 'tap-text-if-present':
        try:
            node = wait_for(text=sys.argv[2], timeout_s=3.0)
            tap_node(node)
        except RuntimeError:
            return 0
        return 0
    if cmd == 'assert-texts':
        texts = sys.argv[2:]
        assert_texts_present(texts)
        return 0
    if cmd == 'assert-habit-hub':
        timeout = 50.0
        if len(sys.argv) > 2 and sys.argv[2].replace('.', '', 1).isdigit():
            timeout = float(sys.argv[2])
        assert_habit_hub(timeout_s=timeout)
        return 0
    if cmd == 'wait-sport-tracker':
        timeout = float(sys.argv[2]) if len(sys.argv) > 2 else 150.0
        if not wait_tracker_ready('sport', timeout_s=timeout):
            raise RuntimeError('sport tracker metrics not ready')
        return 0
    if cmd == 'wait-tracker':
        category = sys.argv[2]
        timeout = float(sys.argv[3]) if len(sys.argv) > 3 else 90.0
        if not wait_tracker_ready(category, timeout_s=timeout):
            raise RuntimeError(f'tracker {category} not ready')
        return 0
    if cmd == 'wait-daily-missions':
        timeout = float(sys.argv[2]) if len(sys.argv) > 2 else 240.0
        if not wait_daily_missions_ready(timeout_s=timeout):
            raise RuntimeError('daily missions block not ready')
        return 0
    if cmd == 'assert-theme-pick-selected':
        slug = sys.argv[2]
        timeout = float(sys.argv[3]) if len(sys.argv) > 3 else 25.0
        assert_theme_pick_selected(slug, timeout_s=timeout)
        return 0
    if cmd == 'assert-habit-trackers':
        assert_habit_trackers()
        return 0
    if cmd == 'assert-any':
        texts = sys.argv[2:]
        assert_any_present(texts)
        return 0
    if cmd == 'dump-artifact':
        dump_to(sys.argv[2])
        return 0
    print('unknown command', file=sys.stderr)
    return 2


if __name__ == '__main__':
    raise SystemExit(main())