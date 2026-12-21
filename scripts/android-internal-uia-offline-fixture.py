#!/usr/bin/env python3
"""Vérifie selected/accessibility sur un dump XML artefact smoke (sans adb)."""
from __future__ import annotations

import sys
import xml.etree.ElementTree as ET
from pathlib import Path


def find_element(root: ET.Element, *, resource_id_suffix: str) -> ET.Element | None:
    for el in root.iter('node'):
        rid = el.attrib.get('resource-id', '') or ''
        if rid.endswith(resource_id_suffix) or resource_id_suffix in rid:
            return el
    return None


def element_accessibility_selected(el: ET.Element) -> bool:
    if el.attrib.get('selected', 'false').lower() == 'true':
        return True
    return (
        el.attrib.get('checked', 'false').lower() == 'true'
        and el.attrib.get('checkable', 'false').lower() == 'true'
    )


def check_theme_selected(xml_path: Path, slug: str) -> None:
    root = ET.parse(xml_path).getroot()
    el = find_element(root, resource_id_suffix=f'theme-pick-{slug}')
    if el is None:
        raise SystemExit(f'MISSING theme-pick-{slug} in {xml_path}')
    if not element_accessibility_selected(el):
        raise SystemExit(f'NOT SELECTED theme-pick-{slug}')
    print(f'OK theme-pick-{slug} selected=true ({xml_path.name})')


def main() -> int:
    if len(sys.argv) < 3:
        print('usage: android-internal-uia-offline-fixture.py <ui.xml> <theme-slug>', file=sys.stderr)
        return 2
    check_theme_selected(Path(sys.argv[1]), sys.argv[2])
    return 0


if __name__ == '__main__':
    raise SystemExit(main())