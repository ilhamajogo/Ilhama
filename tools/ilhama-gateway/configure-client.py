#!/usr/bin/env python3
"""Apply the Ilhama configuration before compiling pinned OTClient source."""
from pathlib import Path
import re
import sys

root = Path(sys.argv[1]).resolve()
init = root / "init.lua"
source = init.read_text()
old = source
source, n = re.subn(r"(?s)    clientAssets = \{.*?\n    \}, -- ./client_assets",
                    "    clientAssets = { enabled = false }, -- authorized local assets only", source, count=1)
assert n == 1, "upstream clientAssets configuration changed"
begin = source.index("Servers_init = {}")
end = source.index('g_app.setName(', begin)
source = source[:begin] + """Servers_init = {
    ["https://ilhama-gateway-test.onrender.com/login"] = {
        port = 443, protocol = 1525, httpLogin = true, useAuthenticator = false
    }
}

""" + source[end:]
assert source != old
init.write_text(source)
# Do not downgrade encrypted requests to plaintext if the secure endpoint fails.
login = root / "src/framework/net/httplogin.cpp"
code = login.read_text()
old_fallback = """        if (!httpLogin && (!result || result.status != Success) && !cancelled.load()) {
            result = doRequest(true);
        }"""
assert code.count(old_fallback) == 1, "browser login fallback changed"
login.write_text(code.replace(old_fallback, ""))
print("Ilhama browser configuration applied; authorized 15.25 assets still required.")

# Mobile WebGL experiment: avoid nested rendering jobs waiting on the same pool.
# Retain the native renderer for non-browser targets.
application = root / "src/framework/core/graphicalapplication.cpp"
code = application.read_text()
needle = "            } else if (canDrawMap()) {\n"
assert code.count(needle) == 1
code = code.replace(needle, needle + """#ifdef __EMSCRIPTEN__
                if (canDrawForeground)
                    g_ui.render(DrawPoolType::FOREGROUND);
                m_drawEvents->draw(DrawPoolType::MAP);
                for (const auto type : { DrawPoolType::LIGHT, DrawPoolType::FOREGROUND_MAP }) {
                    if (m_drawEvents->canDraw(type))
                        m_drawEvents->draw(type);
                }
#else
""")
needle = "                tasks.wait();\n                tasks.clear();"
assert code.count(needle) == 1
code = code.replace(needle, needle + "\n#endif")
application.write_text(code)

# Map sprites use a separate texture atlas from the desktop UI. Disable the
# map atlas for the compatibility build; use individual textures instead.
config = root / "config.ini"
code = config.read_text()
assert code.count("mapAtlasSize = 0") == 1
config.write_text(code.replace("mapAtlasSize = 0", "mapAtlasSize = -1"))
print("Ilhama experimental browser renderer: sequential draw preparation, map atlas disabled.")
