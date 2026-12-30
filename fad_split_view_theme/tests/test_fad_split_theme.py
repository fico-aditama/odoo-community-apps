import base64

from odoo.exceptions import AccessError, ValidationError
from odoo.tests import HttpCase, TransactionCase, new_test_user, tagged


@tagged("post_install", "-at_install")
class TestFadTheme(HttpCase):
    @classmethod
    def setUpClass(cls):
        super().setUpClass()
        cls.partners = cls.env["res.partner"].create(
            [{"name": name} for name in ("Fad Alpha", "Fad Beta", "Fad Gamma")]
        )
        list_view = cls.env["ir.ui.view"].create({
            "name": "fad.partner.list",
            "model": "res.partner",
            "arch": '<list default_order="name"><field name="name"/><field name="phone"/><field name="country_id" optional="show"/></list>',
        })
        action = cls.env["ir.actions.act_window"].create({
            "name": "Fad Partners",
            "res_model": "res.partner",
            "domain": [("id", "in", cls.partners.ids)],
            "view_mode": "list,form",
            "view_id": list_view.id,
        })
        countries = cls.env["ir.actions.act_window"].create({
            "name": "Fad Countries",
            "res_model": "res.country",
            "view_mode": "list,form",
        })
        app = cls.env["ir.ui.menu"].create({"name": "Fad App", "sequence": 0})
        cls.env["ir.ui.menu"].create([
            {"name": "Fad Partners", "parent_id": app.id, "action": f"{action._name},{action.id}"},
            {"name": "Fad Countries", "parent_id": app.id, "action": f"{countries._name},{countries.id}"},
        ])
        group = cls.env["ir.ui.menu"].create({"name": "Fad Group", "parent_id": app.id})
        cls.env["ir.ui.menu"].create(
            {"name": "Fad Deep", "parent_id": group.id, "action": f"{countries._name},{countries.id}", "sequence": 99}
        )
        cls.action = action

    def test_sidebar_and_split_view(self):
        self.start_tour(f"/odoo/action-{self.action.id}", "fad_split_theme_tour", login="admin")
        self.assertEqual(self.partners.mapped("phone"), ["REF-A", False, "REF-G"])
        self.assertEqual(self.partners.mapped("name"), ["Fad Alpha", "Fad Beta", "Fad Gamma"])

    def test_list_tools(self):
        alpha, beta, gamma = self.partners
        self.env["ir.attachment"].create(
            {"name": "fad.txt", "raw": b"Fad", "res_model": "res.partner", "res_id": alpha.id})
        self.action.domain = [("name", "like", "Fad "), ("is_company", "=", False), ("user_ids", "=", False)]
        self.start_tour(f"/odoo/action-{self.action.id}", "fad_split_theme_list_tools_tour", login="admin")
        self.assertEqual(beta.name, "Fad Beta Two")
        self.assertFalse(gamma.exists())
        copy = self.env["res.partner"].with_context(active_test=False).search([("name", "=", "Fad Beta Two (copy)")])
        self.assertEqual(copy.mapped("active"), [False])

    def test_create_several_records(self):
        self.start_tour(f"/odoo/action-{self.action.id}", "fad_split_theme_batch_tour", login="admin")
        created = self.env["res.partner"].search([("name", "in", ("Fad One", "Fad Two"))], order="name")
        self.assertEqual(created.mapped("phone"), ["111", "222"])
        self.assertEqual(created.mapped("country_id.code"), ["ID", "JP"])

    def test_panel_and_form(self):
        self.partners[0].phone = "100"
        self.start_tour(f"/odoo/action-{self.action.id}", "fad_split_theme_panel_tour", login="admin")
        self.assertEqual(self.partners[0].phone, "900")
        own = self.env["fad.split.theme.settings"].search([("user_id", "=", self.env.ref("base.user_admin").id)])
        self.assertEqual((own.leave_mode, own.chatter, own.font), ("ask", "below", "inter"))

    def test_login_page(self):
        page = self.env.ref("fad_split_view_theme.login_page")
        page.layout = "odoo"
        self.assertNotIn("fad_login", self.url_open("/web/login").text)
        page.write({
            "layout": "split", "tagline": "<b>Fad</b>",
            "background_image": base64.b64encode(base64.b64decode(
                "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==")),
        })
        text = self.url_open("/web/login").text
        self.assertIn("fad_login_layout_split", text)
        self.assertIn("&lt;b&gt;Fad&lt;/b&gt;", text)
        self.assertEqual(text.count('name="password"'), 1)
        self.assertEqual(self.url_open("/fad_split_view_theme/login_background/1").headers["Content-Type"], "image/png")


@tagged("post_install", "-at_install")
class TestFadThemeSettings(TransactionCase):
    @classmethod
    def setUpClass(cls):
        super().setUpClass()
        cls.user = new_test_user(cls.env, "fad_user", groups="base.group_user")
        cls.other = new_test_user(cls.env, "fad_other", groups="base.group_user")

    def test_choices(self):
        Settings = self.env["fad.split.theme.settings"]
        Settings.with_user(self.user).save_theme({"font": "inter", "user_id": self.other.id})
        self.assertEqual(Settings.with_user(self.user).get_theme()["font"], "inter")
        self.assertTrue(Settings.with_user(self.other).get_theme()["is_default"])
        with self.assertRaises(AccessError):
            Settings.with_user(self.user).save_theme({"font": "roboto"}, for_everyone=True)
        with self.assertRaises(AccessError):
            Settings.with_user(self.user).save_theme({}, brand_color="#112233")
        Settings.with_user(self.env.ref("base.user_admin")).save_theme({"font": "roboto"}, for_everyone=True)
        self.assertEqual(Settings.with_user(self.other).get_theme()["font"], "roboto")
        self.assertEqual(Settings.with_user(self.user).get_theme()["font"], "inter")
        self.assertEqual(Settings.with_user(self.user).reset_theme()["font"], "roboto")

    def test_brand(self):
        Settings = self.env["fad.split.theme.settings"].with_user(self.env.ref("base.user_admin"))
        Settings.save_theme({}, brand_color="#2d8a4e")
        self.assertEqual(self.env["ir.asset"].search_count([("path", "=", "/_custom/fad_split_view_theme/brand.scss")]), 4)
        css = self.env["ir.qweb"]._get_asset_bundle("web.assets_backend", js=False).css().raw.decode()
        self.assertIn("#2d8a4e", css.lower())
        with self.assertRaises(ValidationError):
            Settings.save_theme({}, brand_color="red; } body { display: none")
        Settings.save_theme({}, brand_color="#0b6e63")
        self.assertFalse(self.env["ir.asset"].search_count([("path", "=", "/_custom/fad_split_view_theme/brand.scss")]))

    def test_batch_keeps_defaults(self):
        Batch = self.env["fad.split.theme.batch"].with_user(self.env.ref("base.user_admin"))
        Partner = self.env["res.partner"]
        lines = [{"name": "Fad A", "active": "", "phone": ""}, {"name": "Fad B", "active": "", "phone": "1"}]
        self.assertEqual(Batch.create_many("res.partner", lines), {"count": 2, "errors": []})
        self.assertEqual(Partner.search_count([("name", "in", ("Fad A", "Fad B"))]), 2, "Not archived")
        result = Batch.create_many("res.partner", [{"name": "Fad C"}, {"name": "Fad D", "country_id": "Nowhere"}])
        self.assertEqual((result["count"], result["errors"][0]["line"]), (0, 1))
        self.assertFalse(Partner.search_count([("name", "=", "Fad C")]))
        result = self.env["fad.split.theme.batch"].with_user(self.user).create_many("res.country", [{"name": "Fad", "code": "FQ"}])
        self.assertEqual(result["count"], 0, "The rights of the user count")
        self.assertTrue(result["errors"])
        self.assertFalse(self.env["res.country"].search_count([("name", "=", "Fad")]))

    def test_batch_same_name(self):
        """Two records with the same name: ask, never guess."""
        self.env["res.partner"].create([{"name": "Fad Twin", "ref": "TWIN-1"}, {"name": "Fad Twin", "ref": "TWIN-2"}])
        Batch = self.env["fad.split.theme.batch"].with_user(self.env.ref("base.user_admin"))
        result = Batch.create_many("res.partner", [{"name": "Fad E"}, {"name": "Fad F", "parent_id": "Fad Twin"}])
        self.assertEqual((result["count"], [error["line"] for error in result["errors"]]), (0, [1]))
        self.assertIn("Fad Twin", result["errors"][0]["message"])
        self.assertFalse(self.env["res.partner"].search_count([("name", "in", ("Fad E", "Fad F"))]))
        self.assertEqual(Batch.create_many("res.partner", [{"name": "Fad F", "parent_id": "TWIN-2"}])["errors"], [])
        self.assertEqual(self.env["res.partner"].search([("name", "=", "Fad F")]).parent_id.ref, "TWIN-2")

    def test_batch_time_zone(self):
        """The browser sends UTC: a user in Jakarta gets the time that was typed."""
        if "sale.order" not in self.env:
            self.skipTest("sale is not installed")
        admin = self.env.ref("base.user_admin")
        admin.tz = "Asia/Jakarta"
        self.env["res.partner"].create({"name": "Fad Customer"})
        Batch = self.env["fad.split.theme.batch"].with_user(admin).with_context(tz="Asia/Jakarta")
        line = {"partner_id": "Fad Customer", "date_order": "2026-12-30 02:00:00"}
        self.assertEqual(Batch.create_many("sale.order", [line])["errors"], [])
        order = self.env["sale.order"].search([("partner_id.name", "=", "Fad Customer")])
        self.assertEqual(str(order.date_order), "2026-12-30 02:00:00")

    def test_batch_sale_order(self):
        if "sale.order" not in self.env:
            self.skipTest("sale is not installed")
        self.env["res.partner"].create({"name": "Fad Customer"})
        Batch = self.env["fad.split.theme.batch"].with_user(self.env.ref("base.user_admin"))
        self.assertEqual(Batch.get_missing("sale.order"), ["partner_id"])
        empty = {"partner_id": "Fad Customer", "name": "", "partner_shipping_id": "", "date_order": ""}
        self.assertEqual(Batch.create_many("sale.order", [empty, dict(empty)])["errors"], [])
        orders = self.env["sale.order"].search([("partner_id.name", "=", "Fad Customer")])
        self.assertEqual(len(set(orders.mapped("name")) - {"New", "/", False}), 2)
        self.assertTrue(all(order.partner_shipping_id and order.date_order for order in orders))

    def test_tabs(self):
        Tab = self.env["fad.split.theme.tab"].with_user(self.user)
        self.assertEqual(Tab.toggle_tab("res.partner", "filter||Archived|"), ["filter||Archived|"])
        self.assertEqual(Tab.with_user(self.other).get_tabs("res.partner"), [])
        self.assertEqual(Tab.toggle_tab("res.partner", "filter||Archived|"), [])


@tagged("post_install", "-at_install")
class TestFadThemeOtherLists(HttpCase):
    """Lists of other apps have their own controller and template. On a wide screen."""

    browser_size = "1920x1080"

    def _check_list(self, model, js_class, vals):
        if model not in self.env:
            self.skipTest(f"{model} is not installed")
        view = self.env["ir.ui.view"].search(
            [("model", "=", model), ("type", "=", "list"), ("arch_db", "ilike", f"%{js_class}%")], limit=1
        )
        self.assertTrue(view)
        record = self.env[model].create(vals)
        action = self.env["ir.actions.act_window"].create({
            "name": "Fad Records",
            "res_model": model,
            "view_mode": "list,form",
            "view_id": view.id,
            "domain": [("id", "=", record.id)],
        })
        self.start_tour(f"/odoo/action-{action.id}", "fad_split_theme_other_list_tour", login="admin")

    def test_project_task_list(self):
        if "project.project" not in self.env:
            self.skipTest("project is not installed")
        project = self.env["project.project"].create({"name": "Fad Project"})
        self._check_list(
            "project.task", "project_task_list", {"name": "Fad Record", "project_id": project.id}
        )

    def test_purchase_list(self):
        partner = self.env["res.partner"].create({"name": "Fad Record"})
        self._check_list("purchase.order", "purchase_dashboard_list", {"partner_id": partner.id})
