import base64
import re

from odoo import api, fields, models
from odoo.exceptions import AccessError, ValidationError

DEFAULT_BRAND = "#0b6e63"
BRAND_URL = "/_custom/fad_split_view_theme/brand.scss"
BRAND_BUNDLES = (
    "web.assets_backend",
    "web.assets_web_dark",
    "web.assets_backend_lazy",
    "web.assets_backend_lazy_dark",
)
CHOICES = (
    "menu_mode", "chatter", "font", "text_size", "text_scale", "leave_mode",
    "pdf_mode", "show_tabs", "show_filters", "show_recent",
)


class FadThemeSettings(models.Model):
    _name = "fad.split.theme.settings"
    _description = "Theme settings"
    _rec_name = "user_id"

    user_id = fields.Many2one(
        "res.users", ondelete="cascade", index=True,
        help="Empty: the settings of everyone who did not choose their own.",
    )
    menu_mode = fields.Selection(
        [("sidebar", "Sidebar"), ("home", "Home menu")], string="Apps menu", required=True, default="sidebar")
    chatter = fields.Selection([("below", "Below"), ("beside", "Beside")], required=True, default="beside")
    font = fields.Selection(
        [
            ("inter", "Inter"), ("jakarta", "Plus Jakarta Sans"), ("nunito", "Nunito"),
            ("opensans", "Open Sans"), ("roboto", "Roboto"), ("device", "System"),
        ],
        required=True, default="inter")
    text_size = fields.Selection(
        [("small", "Small"), ("normal", "Normal"), ("large", "Large"), ("custom", "Custom")],
        required=True, default="normal")
    text_scale = fields.Integer(string="Text size (%)", required=True, default=100)
    leave_mode = fields.Selection(
        [("save", "Save"), ("ask", "Ask first")], string="Leaving a form with changes", required=True, default="save")
    pdf_mode = fields.Selection(
        [("download", "Download"), ("preview", "Preview"), ("print", "Print")],
        string="PDF reports", required=True, default="download")
    show_tabs = fields.Boolean(string="Tabs above the records", default=True)
    show_filters = fields.Boolean(string="Filters under the column titles", default=True)
    show_recent = fields.Boolean(string="Recent menus and records", default=True)
    # Compiled in the stylesheet, so one for everyone. Only read on the default settings.
    brand_color = fields.Char(required=True, default=DEFAULT_BRAND)

    _user_uniq = models.Constraint("unique(user_id)", "A user has only one theme.")

    @api.constrains("text_scale")
    def _check_text_scale(self):
        if any(not 75 <= settings.text_scale <= 150 for settings in self):
            raise ValidationError(self.env._("The text size goes from 75% to 150%."))

    @api.constrains("brand_color")
    def _check_brand_color(self):
        if any(not re.fullmatch(r"#[0-9a-fA-F]{6}", settings.brand_color or "") for settings in self):
            raise ValidationError(self.env._("A colour looks like #0b6e63."))

    # ------------------------------------------------------------------
    # Used by the web client
    # ------------------------------------------------------------------

    @api.model
    def _get_default(self):
        Settings = self.sudo()
        return Settings.search([("user_id", "=", False)], limit=1) or Settings.create({})

    @api.model
    def _get_own(self):
        return self.sudo().search([("user_id", "=", self.env.uid)], limit=1)

    @api.model
    def get_theme(self):
        default = self._get_default()
        settings = self._get_own() or default
        return {
            **{name: settings[name] for name in CHOICES},
            "brand_color": default.brand_color,
            "is_default": settings == default,
        }

    @api.model
    def save_theme(self, choices, for_everyone=False, brand_color=None):
        """Keep the choices of the user. An administrator can make them the default, and pick the brand."""
        vals = {name: choices[name] for name in CHOICES if name in choices}
        default = self._get_default()
        if (for_everyone or brand_color) and not self.env.user._is_system():
            raise AccessError(self.env._("Only an administrator changes the theme of everyone."))
        if brand_color and brand_color != default.brand_color:
            default.brand_color = brand_color
            default._write_brand_asset()
        if for_everyone:
            default.write(vals)
            self._get_own().unlink()
        elif own := self._get_own():
            own.write(vals)
        else:
            self.sudo().create({**vals, "user_id": self.env.uid})
        return self.get_theme()

    @api.model
    def reset_theme(self):
        self._get_own().unlink()
        return self.get_theme()

    def _write_brand_asset(self):
        """The colour is a variable read first by the stylesheets of the web client."""
        self.ensure_one()
        Asset = self.env["ir.asset"].sudo().with_context(active_test=False)
        Attachment = self.env["ir.attachment"].sudo()
        assets = Asset.search([("path", "=", BRAND_URL)])
        attachment = Attachment.search([("url", "=", BRAND_URL)], limit=1)
        if self.brand_color == DEFAULT_BRAND:
            assets.unlink()
            attachment.unlink()
            return
        datas = base64.b64encode(f"$fad-brand: {self.brand_color} !default;\n".encode())
        if attachment:
            attachment.datas = datas
        else:
            Attachment.create({
                "name": "brand.scss", "type": "binary", "mimetype": "text/scss", "url": BRAND_URL, "datas": datas,
            })
        Asset.create([
            {"name": f"Split View Theme brand: {bundle}", "bundle": bundle, "directive": "prepend", "path": BRAND_URL}
            for bundle in set(BRAND_BUNDLES) - set(assets.mapped("bundle"))
        ])
        self.env.registry.clear_cache("assets")


class FadThemeTab(models.Model):
    _name = "fad.split.theme.tab"
    _description = "Filter shown as a tab above the records"
    _order = "id"

    user_id = fields.Many2one("res.users", required=True, ondelete="cascade", index=True)
    res_model = fields.Char(required=True)
    key = fields.Char(required=True, help="Kind, field and name of the filter in the search menu.")

    _tab_uniq = models.Constraint("unique(user_id, res_model, key)", "This tab is already there.")

    @api.model
    def get_tabs(self, res_model):
        return self.sudo().search([("user_id", "=", self.env.uid), ("res_model", "=", res_model)]).mapped("key")

    @api.model
    def toggle_tab(self, res_model, key):
        domain = [("user_id", "=", self.env.uid), ("res_model", "=", res_model), ("key", "=", key)]
        if tab := self.sudo().search(domain):
            tab.unlink()
        else:
            self.sudo().create({"user_id": self.env.uid, "res_model": res_model, "key": key})
        return self.get_tabs(res_model)
