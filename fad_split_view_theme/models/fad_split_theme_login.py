import re

from odoo import api, fields, models
from odoo.exceptions import ValidationError
from odoo.tools.image import image_data_uri

from .fad_split_theme_settings import DEFAULT_BRAND

HEX_COLOR = re.compile(r"#[0-9a-fA-F]{6}")


class FadThemeLogin(models.Model):
    _name = "fad.split.theme.login"
    _description = "Login page"
    _rec_name = "layout"

    layout = fields.Selection(
        [("odoo", "Odoo"), ("card", "Card"), ("split", "Split screen"), ("full", "Full picture")],
        string="Template", required=True, default="odoo")
    card_color = fields.Char(string="Card color", required=True, default="#ffffff")
    glass = fields.Boolean(string="Glass effect", help="The page shows through the card.")
    logo = fields.Image(max_width=512, max_height=512, help="Empty: the logo of the company.")
    background_image = fields.Image(max_width=2560, max_height=1600, help="Empty: the colour of the theme.")
    tagline = fields.Char(help="A line under the logo.")

    def _compute_display_name(self):
        self.display_name = self.env._("Login page")

    @api.constrains("card_color")
    def _check_card_color(self):
        if any(not HEX_COLOR.fullmatch(page.card_color or "") for page in self):
            raise ValidationError(self.env._("A colour looks like #ffffff."))

    @api.model
    def _get_page(self):
        # The one the form edits: a rollback to an older version can leave another row behind.
        return self.env.ref("fad_split_view_theme.login_page", raise_if_not_found=False) or self.browse()

    @api.model
    def get_login_look(self):
        """What the login page shows, or False to leave the one of Odoo. No secret here: visitors see it."""
        page = self._get_page().sudo()
        if not page or page.layout == "odoo":
            return False
        red, green, blue = (int(page.card_color[i:i + 2], 16) for i in (1, 3, 5))
        brand = self.env["fad.split.theme.settings"].sudo().search([("user_id", "=", False)], limit=1).brand_color
        style = [
            f"--fad-login-brand: {brand or DEFAULT_BRAND}",
            f"--fad-login-card: rgba({red}, {green}, {blue}, {0.55 if page.glass else 1})",
            f"--fad-login-text: {'#ffffff' if red * .299 + green * .587 + blue * .114 < 140 else '#1f2426'}",
        ]
        if page.background_image:
            unique = int(page.write_date.timestamp())
            style.append(f"--fad-login-picture: url(/fad_split_view_theme/login_background/{unique})")
        return {
            "layout": page.layout,
            "glass": page.glass,
            "style": "; ".join(style),
            "logo": image_data_uri(page.logo) if page.logo else "/web/binary/company_logo",
            "tagline": page.tagline or "",
        }
