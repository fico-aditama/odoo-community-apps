from odoo.tests import HttpCase, new_test_user, tagged


@tagged("post_install", "-at_install")
class TestFadPets(HttpCase):

    @classmethod
    def setUpClass(cls):
        super().setUpClass()
        cls.user = new_test_user(cls.env, "fad_pets_user", groups="base.group_user")

    def test_choice_of_a_user(self):
        self.start_tour("/odoo", "fad_pets_tour", login="fad_pets_user")
        settings = self.user.res_users_settings_id
        self.assertEqual(settings.fad_pets, "akita")
        self.assertEqual(settings.fad_pets_size, "large")
        self.start_tour("/odoo", "fad_pets_saved_tour", login="fad_pets_user")
        settings.invalidate_recordset()
        self.assertFalse(settings.fad_pets)

    def test_others_keep_theirs(self):
        other = new_test_user(self.env, "fad_pets_other", groups="base.group_user")
        Settings = self.env["res.users.settings"]
        mine, theirs = (Settings._find_or_create_for_user(user) for user in (self.user, other))
        mine.with_user(self.user).set_res_users_settings({"fad_pets": "cat_1"})
        self.assertEqual(mine.fad_pets, "cat_1")
        self.assertEqual(theirs.fad_pets, "cat_4,golden_retriever")
