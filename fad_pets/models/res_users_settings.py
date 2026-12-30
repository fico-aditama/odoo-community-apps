from odoo import fields, models


class ResUsersSettings(models.Model):
    _inherit = "res.users.settings"

    fad_pets = fields.Char(default="cat_4,golden_retriever", help="Names of the animals on the screen, with commas.")
    fad_pets_size = fields.Selection(
        [("small", "Small"), ("medium", "Medium"), ("large", "Large")], default="medium", required=True)
