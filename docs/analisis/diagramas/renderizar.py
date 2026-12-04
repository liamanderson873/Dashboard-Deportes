"""Validate and render the repository's local PlantUML sources as SVG."""

import argparse
from pathlib import Path
import subprocess


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--jar", required=True, type=Path, help="Ruta del JAR oficial de PlantUML")
    args = parser.parse_args()
    jar = args.jar.resolve()
    if not jar.is_file():
        parser.error(f"No existe el JAR: {jar}")
    directory = Path(__file__).resolve().parent
    sources = sorted(directory.glob("*.puml"))
    if not sources:
        parser.error("No hay fuentes .puml en la carpeta de diagramas")
    subprocess.run(
        ["java", "-Djava.awt.headless=true", "-jar", str(jar), "-charset", "UTF-8",
         "-tsvg", "-nometadata", "-failfast2", *[str(p) for p in sources]],
        check=True, cwd=directory,
    )
    print(f"Generados {len(sources)} diagramas SVG en {directory}")


if __name__ == "__main__":
    main()
