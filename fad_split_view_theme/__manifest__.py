{
    "name": "Split View Theme",
    "version": "19.0.1.0.1",
    "category": "Themes/Backend",
    "summary": "Open a record next to its list, with a side menu, a search in each column, and pinned filters",
    "author": "FAD",
    "website": "https://github.com/fico-aditama/odoo-community-apps",
    "license": "LGPL-3",
    "depends": ["mail"],
    "data": [
        "security/ir.model.access.csv",
        "data/fad_split_theme_data.xml",
        "views/fad_split_theme_login_views.xml",
        "views/login_templates.xml",
    ],
    "assets": {
        # Colours, radius and font of the web client only: not the website, not the reports.
        "web.assets_backend": [
            ("prepend", "fad_split_view_theme/static/scss/colors.scss"),
            ("before", "web/static/src/scss/pre_variables.scss", "fad_split_view_theme/static/scss/shape.scss"),
            # Before the templates that copy these ones.
            ("after", "web/static/src/webclient/navbar/navbar.xml", "fad_split_view_theme/static/src/shell/navbar.xml"),
            ("after", "web/static/src/search/control_panel/control_panel.xml", "fad_split_view_theme/static/src/control_panel/control_panel.xml"),
            ("after", "web/static/src/views/list/list_renderer.xml", "fad_split_view_theme/static/src/list/list_renderer.xml"),
            ("after", "web/static/src/views/form/form_controller.xml", "fad_split_view_theme/static/src/form/form_controller.xml"),
            ("after", "web/static/src/search/search_bar_menu/search_bar_menu.xml", "fad_split_view_theme/static/src/tabs/search_bar_menu.xml"),
            "fad_split_view_theme/static/src/**/*",
            "fad_split_view_theme/static/src_login/login.scss",
        ],
        "web.assets_web_dark": [
            ("prepend", "fad_split_view_theme/static/scss/colors.dark.scss"),
        ],
        "web.assets_backend_lazy": [
            ("prepend", "fad_split_view_theme/static/scss/colors.scss"),
        ],
        "web.assets_backend_lazy_dark": [
            ("prepend", "fad_split_view_theme/static/scss/colors.dark.scss"),
        ],
        "web.assets_frontend": [
            "fad_split_view_theme/static/src_login/login.scss",
        ],
        "web.assets_tests": [
            "fad_split_view_theme/static/tests/tours/**/*",
        ],
    },
    "images": [
        "static/description/cover.png",
        "static/description/split_view_screenshot.png",
    ],
    "uninstall_hook": "uninstall_hook",
    "installable": True,
}
