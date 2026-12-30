from odoo import models


class IrHttp(models.AbstractModel):
    _inherit = "ir.http"

    def session_info(self):
        result = super().session_info()
        if self.env.user._is_internal():
            result["fad_split_view_theme"] = self.env["fad.split.theme.settings"].get_theme()
        return result
