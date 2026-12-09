#!/usr/bin/env python3
"""Helpers UIAutomator dump pour le smoke Android internal QA."""
from __future__ import annotations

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


def assert_habit_hub(*, timeout_s: float = 50.0) -> None:
    """7 habitudes MASTERPIECE — liste verticale, scroll jusqu'à repères testID stables."""
    deadline = time.monotonic() + timeout_s
    missing: list[str] = list(HABIT_HUB_CATEGORIES)
    while time.monotonic() < deadline and missing:
        root = dump_ui(timeout_s=min(12.0, deadline - time.monotonic()))
        hay = haystack(root)
        missing = [c for c in HABIT_HUB_CATEGORIES if not habit_hub_marker(hay, c)]
        if not missing:
            return
        scroll_down()
    raise RuntimeError(f'Missing habit hub markers after scroll: {missing}')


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


def habit_hub_marker(hay: str, category_id: str) -> bool:
    """RN testID appears as resource-id and/or content-desc on Android."""
    dash = f'habit-hub-{category_id}'
    under = dash.replace('-', '_')
    return dash in hay or under in hay


def tap_tab(suffix: str) -> None:
    label = TAB_LABELS.get(suffix, suffix)
    node = wait_for(text=label, timeout_s=40.0)
    tap_node(node)
    time.sleep(2.0)


def scroll_down() -> None:
    """Scroll vertical (camp / quêtes dans TabScrollView)."""
    adb('shell', 'input', 'swipe', '540', '1650', '540', '450', '350', check=True)
    time.sleep(1.2)


def input_text(text: str) -> None:
    safe = text.replace(' ', '%s')
    adb('shell', 'input', 'text', safe, check=True)
    time.sleep(0.4)


def read_lifestyle_points(timeout_s: float = 20.0) -> int:
    deadline = time.monotonic() + timeout_s
    pat = re.compile(r'Points motivation (\d+)')
    star_pat = re.compile(r'★\s*(\d+)')
    while time.monotonic() < deadline:
        root = dump_ui(timeout_s=min(12.0, deadline - time.monotonic()))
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
        time.sleep(0.8)
    raise RuntimeError('Points motivation introuvables dans la hiérarchie UI')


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
        node = wait_for(contains=sys.argv[2])
        tap_node(node)
        return 0
    if cmd == 'tap-tab':
        tap_tab(sys.argv[2])
        return 0
    if cmd == 'scroll-down':
        scroll_down()
        return 0
    if cmd == 'input-text':
        input_text(sys.argv[2])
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