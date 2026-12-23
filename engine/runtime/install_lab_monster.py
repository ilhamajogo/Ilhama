"""Register only the original fixture monster in a disposable checkout."""
import sys
import xml.etree.ElementTree as ET
from pathlib import Path

path = Path(sys.argv[1])
tree = ET.parse(path)
root = tree.getroot()
assert root.tag == "monsters"
name = "Ilhama Lab Mossling"
assert not any(m.get("name","").casefold() == name.casefold() for m in root)
ET.SubElement(root, "monster", {
    "name": name,
    "file": "monsters/ilhama_lab_mossling.xml",
})
tree.write(path, encoding="utf-8", xml_declaration=True)
