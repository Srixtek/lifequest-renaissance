#!/usr/bin/env python3
"""Helpers UIAutomator dump pour le smoke Android internal QA."""
from __future__ import annotations

import re
import subprocess
import sys
import time
import xml.etree.ElementTree as ET
from dataclasses import dataclass
from typing import Iterable

DUMP_PATH = '/sdcard/android-internal-ui.xml'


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


def adb(*args: str) -> subprocess.CompletedProcess[str]:
    return subprocess.run(['adb', *args], check=False, capture_output=True, text=True)


def dump_ui(timeout_s: float = 25.0) -> ET.Element:
    deadline = time.time() + timeout_s
    last_err = ''
    while time.time() < deadline:
        adb('shell', 'uiautomator', 'dump', DUMP_PATH)
        pull = adb('pull', DUMP_PATH, '/tmp/android-internal-ui.xml')
        if pull.returncode == 0:
            try:
                return ET.parse('/tmp/android-internal-ui.xml').getroot()
            except ET.ParseError as exc:
                last_err = str(exc)
        time.sleep(1.5)
    raise RuntimeError(f'UIAutomator dump failed: {last_err}')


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


def find_node(root: ET.Element, *, text: str | None = None, resource_id: str | None = None, desc: str | None = None) -> Node | None:
    for node in iter_nodes(root):
        if text is not None and node.text == text:
            return node
        if desc is not None and node.desc == desc:
            return node
        if resource_id is not None and node.resource_id.endswith(resource_id):
            return node
    return None


def tap_node(node: Node) -> None:
    x, y = node.center
    adb('shell', 'input', 'tap', str(x), str(y))


def wait_for(
    *,
    timeout_s: float = 45.0,
    text: str | None = None,
    resource_id: str | None = None,
    desc: str | None = None,
) -> Node:
    deadline = time.time() + timeout_s
    while time.time() < deadline:
        root = dump_ui(timeout_s=8.0)
        node = find_node(root, text=text, resource_id=resource_id, desc=desc)
        if node:
            return node
        time.sleep(1.2)
    label = text or resource_id or desc or '?'
    raise RuntimeError(f'UI assertion timeout: missing {label}')


def assert_texts_present(texts: list[str], root: ET.Element | None = None) -> None:
    root = root or dump_ui()
    hay = '\n'.join(f'{n.text}\t{n.desc}\t{n.resource_id}' for n in iter_nodes(root))
    missing = [t for t in texts if t not in hay]
    if missing:
        raise RuntimeError(f'Missing UI texts: {missing}')


TAB_LABELS = {
    'camp': 'Accueil',
    'goals': 'Quêtes',
    'adventure': 'Royaume',
    'character': 'Héros',
    'stats': 'Bilan',
}


def tap_tab(suffix: str) -> None:
    label = TAB_LABELS.get(suffix, suffix)
    node = wait_for(text=label, timeout_s=50.0)
    tap_node(node)
    time.sleep(2.5)


def main() -> int:
    cmd = sys.argv[1]
    if cmd == 'wait':
        wait_for(text=sys.argv[2], timeout_s=float(sys.argv[3]) if len(sys.argv) > 3 else 45.0)
        return 0
    if cmd == 'tap-text':
        node = wait_for(text=sys.argv[2])
        tap_node(node)
        return 0
    if cmd == 'tap-tab':
        tap_tab(sys.argv[2])
        return 0
    if cmd == 'assert-texts':
        texts = sys.argv[2:]
        assert_texts_present(texts)
        return 0
    print('unknown command', file=sys.stderr)
    return 2


if __name__ == '__main__':
    raise SystemExit(main())