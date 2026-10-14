from pathlib import Path
import sys

from rembg import remove


source = Path(sys.argv[1])
destination = Path(sys.argv[2])

destination.parent.mkdir(parents=True, exist_ok=True)
destination.write_bytes(remove(source.read_bytes()))

print(f"Saved {destination}")
