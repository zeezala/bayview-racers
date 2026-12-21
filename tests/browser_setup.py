"""Run integration tests with an isolated, temporary browser profile."""
import os
import sys


def launch_browser(pw):
    # Windows pipes may default to cp1250, which cannot encode the HUD minus sign.
    if sys.platform == 'win32' and hasattr(sys.stdout, 'reconfigure'):
        sys.stdout.reconfigure(encoding='utf-8')
    # Use installed Chrome on Windows and Playwright Chromium elsewhere.
    path = os.environ.get("DD_CHROMIUM_PATH")
    if path:
        return pw.chromium.launch(executable_path=path, headless=True)
    channel = "chrome" if sys.platform == "win32" else None
    return pw.chromium.launch(channel=channel, headless=True)
