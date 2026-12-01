"""Build five 64px pose cells for the Godot art pass from the concept source."""
import argparse
import sys
from pathlib import Path

from PIL import Image

sys.dont_write_bytecode = True
from build import PEOPLE, person


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--output', required=True, type=Path)
    args = parser.parse_args()
    styles = {name: style for name, *style in PEOPLE}
    frames = [person(*styles['mage'], pose=pose) for pose in ('raise', 'release', 'recover')]
    frames.extend(person(*styles['guard'], stride=stride) for stride in (5, -5))
    atlas = Image.new('RGBA', (64 * len(frames), 64))
    for i, frame in enumerate(frames):
        atlas.paste(frame, (64 * i, 0))
    atlas.save(args.output)


if __name__ == '__main__':
    main()
