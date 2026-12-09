"""Inlines sample-snapshot.json into the template and writes specimen.html."""
import json, pathlib
d = pathlib.Path(__file__).parent
snap = json.dumps(json.loads((d / "sample-snapshot.json").read_text()), separators=(",", ":")).replace("</", "<\\/")
(d / "specimen.html").write_text((d / "specimen.template.html").read_text().replace("__SNAPSHOT__", snap))
