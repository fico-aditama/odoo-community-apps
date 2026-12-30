from odoo import http
from odoo.http import request


class FadThemeLogin(http.Controller):

    # The page is shown before the login, so its picture is public.
    @http.route("/fad_split_view_theme/login_background/<string:unique>", type="http", auth="public", readonly=True)
    def login_background(self, unique, **kwargs):
        page = request.env["fad.split.theme.login"].sudo()._get_page()
        if not page.background_image:
            return request.not_found()
        stream = request.env["ir.binary"]._get_image_stream_from(page, "background_image")
        return stream.get_response(immutable=True, max_age=http.STATIC_CACHE_LONG)
