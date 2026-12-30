from . import controllers
from . import models
from .models.fad_split_theme_settings import BRAND_URL


def uninstall_hook(env):
    # Made when a colour is saved, so the uninstall does not know them.
    env["ir.asset"].with_context(active_test=False).search([("path", "=", BRAND_URL)]).unlink()
    env["ir.attachment"].search([("url", "=", BRAND_URL)]).unlink()
